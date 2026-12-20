import { mapStripeEventToEntitlementAction } from '../../src/stripe/entitlementMap'
import type { EntitlementAction, StripeLikeEvent } from '../../src/stripe/entitlementMap'
import { refineUltraActionWithLiveSubscription } from '../../src/stripe/refineEntitlementAction'
import { asSubscriptionId } from '../../src/stripe/subscriptionState'
import {
  liveSubscriptionMatchesRequest,
  shouldAbortOnLiveLookupFailure,
} from '../../src/stripe/webhookUltraPolicy'
import { resolveStripeConfig, type StripeEnv } from './env'
import {
  getInvoice,
  getSubscription,
  invoiceSubscriptionId,
} from './stripeApi'
import { json } from './http'
import { resolveStripeUser } from './resolveUser'
import {
  shouldAttemptReferralReward,
  shouldAttemptReferralRevoke,
} from '../../src/referral/rules'
import {
  applyEntitlementAction,
  claimWebhookEvent,
  markWebhookEvent,
  revokeReferralRewardForPurchase,
  tryCompleteReferralReward,
  upsertStripeCustomer,
} from './supabaseAdmin'
import { verifyStripeWebhook } from './webhookVerify'

function applyFailed(detail: string): boolean {
  return (
    detail.startsWith('grant_failed_') ||
    detail.startsWith('grant_lookup_failed_') ||
    detail.startsWith('renew_failed_') ||
    detail.startsWith('revoke_failed_') ||
    detail.startsWith('reactivate_failed_') ||
    detail.startsWith('revoked_lookup_failed_') ||
    detail.startsWith('reactivate_lookup_failed_')
  )
}

function applyRetryable(detail: string): boolean {
  return (
    detail.startsWith('revoked_lookup_failed_') ||
    detail.startsWith('reactivate_lookup_failed_')
  )
}

function applyHttpStatus(detail: string): number {
  if (applyRetryable(detail)) return 503
  if (applyFailed(detail)) return 500
  return 200
}

function ultraSubscriptionIdFromAction(action: EntitlementAction): string | null {
  if (action.type === 'ignore') return null
  if (action.type === 'revoke' && action.ultraOnly) {
    return asSubscriptionId(action.sourceRef)
  }
  if (
    (action.type === 'grant' || action.type === 'renew') &&
    action.planId === 'ultra'
  ) {
    return asSubscriptionId(action.sourceRef)
  }
  return null
}

async function failLiveSubscriptionVerification(options: {
  admin: { supabaseUrl: string; serviceRoleKey: string }
  eventId: string
  claim: string
  action: EntitlementAction
  detail: string
  error: string
}): Promise<Response> {
  await markWebhookEvent({
    admin: options.admin,
    eventId: options.eventId,
    status: 'failed',
  })
  return json(
    {
      received: false,
      applied: false,
      error: options.error,
      detail: options.detail,
      action: options.action.type,
      idempotency: options.claim,
    },
    { status: 503 },
  )
}

function ultraSubscriptionIdFromObject(
  eventType: string,
  object: Record<string, unknown>,
): string | null {
  if (eventType.startsWith('customer.subscription.')) {
    return asSubscriptionId(object.id)
  }
  if (eventType === 'checkout.session.completed') {
    return asSubscriptionId(object.subscription)
  }
  return null
}

export async function handleStripeWebhook(context: {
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
  if (claim === 'in_flight') {
    return json(
      { received: false, error: 'event_in_flight', idempotency: claim },
      { status: 503 },
    )
  }
  if (claim === 'unavailable') {
    return json(
      {
        received: false,
        error: 'schema_missing',
        detail: 'schema_missing_stripe_webhook_events',
        hint: 'Apply repo migrations 20261218120000_entitlements_v1.sql then 20261218130000_stripe_entitlements.sql to nordlicht-handels (Miguel Freigabe).',
      },
      { status: 503 },
    )
  }

  const object = event.data.object as Record<string, unknown>
  const user = await resolveStripeUser({ admin, object })

  if (event.type === 'checkout.session.completed' && user.ok) {
    const customerId =
      typeof object.customer === 'string' ? object.customer : null
    if (customerId) {
      await upsertStripeCustomer({
        admin,
        userId: user.userId,
        stripeCustomerId: customerId,
        email: typeof object.customer_email === 'string' ? object.customer_email : null,
      })
    }
  }

  let action = mapStripeEventToEntitlementAction(event, config.prices)

  const subscriptionId =
    ultraSubscriptionIdFromAction(action) ??
    ultraSubscriptionIdFromObject(event.type, object)
  let liveSubscriptionVerified = false
  if (subscriptionId) {
    try {
      const live = await getSubscription(config.secretKey, subscriptionId)
      const liveRecord = live as unknown as Record<string, unknown>
      if (!liveSubscriptionMatchesRequest(subscriptionId, liveRecord)) {
        return failLiveSubscriptionVerification({
          admin,
          eventId: event.id,
          claim,
          action,
          error: 'live_subscription_id_mismatch',
          detail: 'live_subscription_id_mismatch',
        })
      }
      liveSubscriptionVerified = true
      action = refineUltraActionWithLiveSubscription(action, liveRecord, {
        stripeEventType: event.type,
      })
      if (
        action.type === 'ignore' &&
        action.reason === 'live_subscription_id_mismatch'
      ) {
        return failLiveSubscriptionVerification({
          admin,
          eventId: event.id,
          claim,
          action,
          error: 'live_subscription_id_mismatch',
          detail: 'live_subscription_id_mismatch',
        })
      }
    } catch {
      if (shouldAbortOnLiveLookupFailure(subscriptionId, action, event.type)) {
        return failLiveSubscriptionVerification({
          admin,
          eventId: event.id,
          claim,
          action,
          error: 'live_subscription_lookup_failed',
          detail: 'live_subscription_lookup_failed',
        })
      }
    }
  }
  if (action.type === 'renew') {
    action = { ...action, allowReactivate: liveSubscriptionVerified }
  }

  if (!user.ok) {
    // Do not grant. Mark processed so Stripe does not retry forever on garbage ids.
    await markWebhookEvent({ admin, eventId: event.id, status: 'processed' })
    return json({
      received: true,
      applied: false,
      detail: user.reason,
      action: action.type,
    })
  }

  const result = await applyEntitlementAction({
    admin,
    userId: user.userId,
    action,
  })

  if (result.schemaMissing) {
    await markWebhookEvent({ admin, eventId: event.id, status: 'failed' })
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

  if (applyFailed(result.detail)) {
    await markWebhookEvent({ admin, eventId: event.id, status: 'failed' })
    return json(
      {
        received: false,
        applied: false,
        error: 'apply_failed',
        detail: result.detail,
        action: action.type,
        idempotency: claim,
      },
      { status: applyHttpStatus(result.detail) },
    )
  }

  let referral: { ok: boolean; detail: string } | null = null

  const objectPaymentIntent =
    typeof object.payment_intent === 'string'
      ? object.payment_intent.trim()
      : ''
  const objectSubscription =
    typeof object.subscription === 'string' ? object.subscription.trim() : ''
  const objectInvoice =
    typeof object.invoice === 'string' ? object.invoice.trim() : ''

  // First successful Flow purchase or Ultra subscribe → referrer Ultra (1 month).
  // Recurring Ultra renewals never reward (action.type === 'renew').
  // Do not gate on result.applied: a Stripe retry after a failed referral RPC
  // sees already_granted and must still complete the reward.
  if (
    shouldAttemptReferralReward({
      actionType: action.type,
      planId: action.type === 'grant' ? action.planId : undefined,
      applyDetail: result.detail,
    }) &&
    action.type === 'grant'
  ) {
    const reward = await tryCompleteReferralReward({
      admin,
      referredUserId: user.userId,
      planId: action.planId,
      sourceRef: action.sourceRef,
      isRenewal: false,
      paymentIntentId:
        objectPaymentIntent ||
        (action.sourceRef.startsWith('pi_') ? action.sourceRef : null),
    })
    referral = { ok: reward.ok, detail: reward.detail }
    if (reward.technical) {
      await markWebhookEvent({ admin, eventId: event.id, status: 'failed' })
      return json(
        {
          received: false,
          applied: result.applied,
          error: 'referral_rpc_failed',
          detail: reward.detail,
          action: action.type,
          idempotency: claim,
          referral,
        },
        { status: 503 },
      )
    }
  } else if (
    shouldAttemptReferralRevoke({
      actionType: action.type,
      reason: action.type === 'revoke' ? action.reason : undefined,
    }) &&
    action.type === 'revoke'
  ) {
    // Prefer subscription ids for referral matching. Ultra Charge.refunded maps
    // without sourceRef and without object.subscription — only pi_… + invoice.
    let revokeSourceRef =
      objectSubscription ||
      (action.sourceRef?.startsWith('sub_')
        ? action.sourceRef.trim()
        : undefined)
    const revokePaymentIntent =
      objectPaymentIntent ||
      (action.sourceRef?.startsWith('pi_') ? action.sourceRef.trim() : '') ||
      undefined

    // Resolve subscription via Invoice so we match qualifying_source_ref=sub_….
    if (!revokeSourceRef && objectInvoice) {
      try {
        const invoice = await getInvoice(config.secretKey, objectInvoice)
        const subscriptionId = invoiceSubscriptionId(invoice)
        if (subscriptionId) revokeSourceRef = subscriptionId
      } catch {
        await markWebhookEvent({ admin, eventId: event.id, status: 'failed' })
        return json(
          {
            received: false,
            applied: result.applied,
            error: 'referral_invoice_lookup_failed',
            detail: 'referral_invoice_lookup_failed',
            action: action.type,
            idempotency: claim,
          },
          { status: 503 },
        )
      }
    }

    if (!revokeSourceRef && !revokePaymentIntent) {
      await markWebhookEvent({ admin, eventId: event.id, status: 'failed' })
      return json(
        {
          received: false,
          applied: result.applied,
          error: 'referral_revoke_ref_unresolved',
          detail: 'referral_revoke_ref_unresolved',
          action: action.type,
          idempotency: claim,
        },
        { status: 503 },
      )
    }

    const revoked = await revokeReferralRewardForPurchase({
      admin,
      sourceRef: revokeSourceRef,
      paymentIntentId: revokePaymentIntent,
    })
    referral = { ok: revoked.ok, detail: revoked.detail }
    if (revoked.technical) {
      await markWebhookEvent({ admin, eventId: event.id, status: 'failed' })
      return json(
        {
          received: false,
          applied: result.applied,
          error: 'referral_rpc_failed',
          detail: revoked.detail,
          action: action.type,
          idempotency: claim,
          referral,
        },
        { status: 503 },
      )
    }
  }

  await markWebhookEvent({ admin, eventId: event.id, status: 'processed' })

  return json({
    received: true,
    applied: result.applied,
    detail: result.detail,
    action: action.type,
    idempotency: claim,
    referral,
  })
}
