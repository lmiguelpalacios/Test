import { mapStripeEventToEntitlementAction } from '../../../src/stripe/entitlementMap'
import type { StripeLikeEvent } from '../../../src/stripe/entitlementMap'
import { resolveStripeConfig, type StripeEnv } from '../../lib/env'
import { json, methodNotAllowed, withCors } from '../../lib/http'
import { resolveUserIdFromStripeObject } from '../../lib/resolveUser'
import {
  shouldAttemptReferralReward,
  shouldAttemptReferralRevoke,
} from '../../../src/referral/rules'
import {
  applyEntitlementAction,
  claimWebhookEvent,
  revokeReferralRewardForPurchase,
  tryCompleteReferralReward,
  upsertStripeCustomer,
} from '../../lib/supabaseAdmin'
import { verifyStripeWebhook } from '../../lib/webhookVerify'

export const onRequestOptions: PagesFunction<StripeEnv> = async (context) =>
  withCors(context.request, new Response(null, { status: 204 }))

export const onRequestPost: PagesFunction<StripeEnv> = async (context) =>
  withCors(context.request, await handleWebhook(context))

export const onRequest: PagesFunction<StripeEnv> = async (context) => {
  if (context.request.method === 'OPTIONS') {
    return withCors(context.request, new Response(null, { status: 204 }))
  }
  if (context.request.method !== 'POST') {
    return withCors(context.request, methodNotAllowed(['POST', 'OPTIONS']))
  }
  return withCors(context.request, await handleWebhook(context))
}

async function handleWebhook(context: {
  request: Request
  env: StripeEnv
}): Promise<Response> {
  const resolved = resolveStripeConfig(context.env)
  if (!resolved.ok) {
    return json(
      { received: false, error: resolved.reason },
      { status: 503 },
    )
  }

  const { config } = resolved
  const payload = await context.request.text()
  const verified = await verifyStripeWebhook({
    payload,
    signatureHeader: context.request.headers.get('Stripe-Signature'),
    webhookSecret: config.webhookSecret,
  })

  if (!verified.ok) {
    return json({ received: false, error: verified.error }, { status: 400 })
  }

  const event = verified.event as unknown as StripeLikeEvent
  if (
    typeof event.id !== 'string' ||
    typeof event.type !== 'string' ||
    !event.data ||
    typeof event.data.object !== 'object' ||
    event.data.object === null
  ) {
    return json({ received: false, error: 'invalid_event_shape' }, { status: 400 })
  }

  const admin = {
    supabaseUrl: config.supabaseUrl,
    serviceRoleKey: config.supabaseServiceRoleKey,
  }

  const claim = await claimWebhookEvent({
    admin,
    eventId: event.id,
    eventType: event.type,
    summary: { type: event.type },
  })
  if (claim === 'duplicate') {
    return json({ received: true, duplicate: true })
  }

  const object = event.data.object as Record<string, unknown>
  const userId = await resolveUserIdFromStripeObject({ admin, object })

  // Persist customer mapping when checkout completes.
  if (event.type === 'checkout.session.completed' && userId) {
    const customerId =
      typeof object.customer === 'string' ? object.customer : null
    if (customerId) {
      await upsertStripeCustomer({
        admin,
        userId,
        stripeCustomerId: customerId,
        email: typeof object.customer_email === 'string' ? object.customer_email : null,
      })
    }
  }

  const action = mapStripeEventToEntitlementAction(event, config.prices)

  if (!userId) {
    // Ack to Stripe so it does not retry forever for orphaned events.
    return json({
      received: true,
      applied: false,
      detail: 'user_unresolved',
      action: action.type,
    })
  }

  const result = await applyEntitlementAction({
    admin,
    userId,
    action,
  })

  // Missing handels migrations: do not ack 200 — Stripe retries after Miguel applies schema.
  // Idempotency table is also absent, so retries are safe until claim succeeds.
  if (result.schemaMissing) {
    return json(
      {
        received: false,
        applied: false,
        error: 'schema_missing',
        detail: result.detail,
        action: action.type,
        idempotency: claim,
        hint: 'Apply repo migrations 20261218120000_entitlements_v1.sql then 20261218130000_stripe_entitlements.sql to nordlicht-handels (Miguel Freigabe).',
      },
      { status: 503 },
    )
  }

  let referral: { ok: boolean; detail: string } | null = null

  // First successful Flow purchase or Ultra subscribe → referrer Ultra (1 month).
  // Recurring Ultra renewals never reward (action.type === 'renew').
  if (
    shouldAttemptReferralReward({
      actionType: action.type,
      applied: result.applied,
      planId: action.type === 'grant' ? action.planId : undefined,
    }) &&
    action.type === 'grant'
  ) {
    referral = await tryCompleteReferralReward({
      admin,
      referredUserId: userId,
      planId: action.planId,
      sourceRef: action.sourceRef,
      isRenewal: false,
    })
  } else if (
    shouldAttemptReferralRevoke({
      actionType: action.type,
      applied: result.applied,
      sourceRef: action.type === 'revoke' ? action.sourceRef : undefined,
    }) &&
    action.type === 'revoke' &&
    action.sourceRef
  ) {
    referral = await revokeReferralRewardForPurchase({
      admin,
      sourceRef: action.sourceRef,
    })
  }

  return json({
    received: true,
    applied: result.applied,
    detail: result.detail,
    action: action.type,
    idempotency: claim,
    referral,
  })
}
