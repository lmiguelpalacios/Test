import type { StripeCheckoutPlanId } from './types'

/** How a Stripe lifecycle event should change user_entitlements. */
export type EntitlementAction =
  | {
      type: 'grant'
      planId: StripeCheckoutPlanId
      /** Stripe object id stored in source_ref (session / subscription / payment). */
      sourceRef: string
      /** null = lifetime (Flow). Ultra uses current_period_end. */
      endsAt: string | null
      metadata: Record<string, string>
    }
  | {
      type: 'revoke'
      /** Match active stripe grants by source_ref and/or plan. */
      sourceRef?: string
      planId?: StripeCheckoutPlanId
      /** When true, only Ultra is revoked — Flow lifetime grants stay. */
      ultraOnly?: boolean
      reason: string
    }
  | {
      type: 'renew'
      planId: 'ultra'
      sourceRef: string
      endsAt: string
      metadata: Record<string, string>
      /** Allow creating a row when none exists (subscription.created before checkout grant). */
      insertIfMissing?: boolean
    }
  | { type: 'ignore'; reason: string }

export type StripeLikeEvent = {
  id: string
  type: string
  data: { object: Record<string, unknown> }
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function unixToIso(value: unknown): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return new Date(value * 1000).toISOString()
}

function metadataPlan(
  metadata: Record<string, unknown> | null | undefined,
): StripeCheckoutPlanId | null {
  const raw = metadata && asString(metadata.plan_id)
  if (raw === 'flow' || raw === 'ultra') return raw
  return null
}

/** Stripe portal cancel often keeps status `active` with `canceled_at` / `cancel_at` set. */
function subscriptionCancellationScheduled(obj: Record<string, unknown>): boolean {
  if (obj.cancel_at_period_end === true) return true
  if (typeof obj.canceled_at === 'number' && Number.isFinite(obj.canceled_at)) {
    return true
  }
  return false
}

function subscriptionPeriodEndIso(obj: Record<string, unknown>): string | null {
  const top = unixToIso(obj.current_period_end)
  if (top) return top
  const items = obj.items as
    | { data?: Array<{ current_period_end?: number }> }
    | undefined
  const itemEnd = items?.data?.[0]?.current_period_end
  return unixToIso(itemEnd)
}

function checkoutIsPaid(obj: Record<string, unknown>): boolean {
  const paymentStatus = asString(obj.payment_status)
  // Stripe hosted Checkout: paid or no_payment_required. Unpaid/missing → no grant.
  if (!paymentStatus) return false
  return paymentStatus === 'paid' || paymentStatus === 'no_payment_required'
}

/**
 * Pure mapping: Stripe webhook event → entitlement mutation.
 * Ultra cancel / delete → immediate revoke. Flow grants are never revoked by Ultra events.
 * Flow lifetime until refund. Refunded payments keep no valid access.
 */
export function mapStripeEventToEntitlementAction(
  event: StripeLikeEvent,
  prices: { flow: string; ultra: string },
): EntitlementAction {
  const obj = event.data.object
  const meta =
    obj.metadata && typeof obj.metadata === 'object'
      ? (obj.metadata as Record<string, unknown>)
      : null

  switch (event.type) {
    case 'checkout.session.completed': {
      const mode = asString(obj.mode)
      const sessionId = asString(obj.id)
      if (!sessionId) return { type: 'ignore', reason: 'missing_session_id' }
      if (!checkoutIsPaid(obj)) {
        return { type: 'ignore', reason: 'checkout_not_paid' }
      }

      const planFromMeta = metadataPlan(meta)
      const rawPlan = meta ? asString(meta.plan_id) : null
      if (rawPlan && !planFromMeta) {
        return { type: 'ignore', reason: 'invalid_plan_metadata' }
      }

      const isFlow = mode === 'payment' || planFromMeta === 'flow'
      const isUltra = mode === 'subscription' || planFromMeta === 'ultra'

      if (isFlow && isUltra && mode === 'payment' && planFromMeta === 'ultra') {
        return { type: 'ignore', reason: 'plan_mode_mismatch' }
      }
      if (isFlow && isUltra && mode === 'subscription' && planFromMeta === 'flow') {
        return { type: 'ignore', reason: 'plan_mode_mismatch' }
      }

      if (isFlow && mode !== 'subscription') {
        const paymentIntent = asString(obj.payment_intent)
        return {
          type: 'grant',
          planId: 'flow',
          // Prefer payment_intent so charge.refunded can match source_ref.
          sourceRef: paymentIntent ?? sessionId,
          endsAt: null,
          metadata: {
            stripe_event_id: event.id,
            checkout_session_id: sessionId,
            payment_intent: paymentIntent ?? '',
            customer: asString(obj.customer) ?? '',
          },
        }
      }

      if (isUltra && mode !== 'payment') {
        const subscriptionId = asString(obj.subscription) ?? sessionId
        return {
          type: 'grant',
          planId: 'ultra',
          sourceRef: subscriptionId,
          // Period end arrives on subscription events; provisional far end until then.
          endsAt: unixToIso(obj.current_period_end) ?? null,
          metadata: {
            stripe_event_id: event.id,
            checkout_session_id: sessionId,
            subscription_id: subscriptionId,
            customer: asString(obj.customer) ?? '',
          },
        }
      }

      return { type: 'ignore', reason: 'unknown_checkout_mode' }
    }

    case 'customer.subscription.created':
    case 'customer.subscription.updated': {
      const subscriptionId = asString(obj.id)
      if (!subscriptionId) return { type: 'ignore', reason: 'missing_subscription_id' }
      const status = asString(obj.status)
      const items = obj.items as
        | { data?: Array<{ price?: { id?: string } }> }
        | undefined
      const priceId = items?.data?.[0]?.price?.id
      const planId =
        metadataPlan(meta) ??
        (typeof priceId === 'string'
          ? priceId === prices.flow
            ? 'flow'
            : priceId === prices.ultra
              ? 'ultra'
              : null
          : null)

      if (planId !== 'ultra') {
        return { type: 'ignore', reason: 'non_ultra_subscription' }
      }

      if (
        status === 'canceled' ||
        status === 'unpaid' ||
        status === 'incomplete_expired'
      ) {
        return {
          type: 'revoke',
          sourceRef: subscriptionId,
          planId: 'ultra',
          ultraOnly: true,
          reason: `subscription_${status}`,
        }
      }

      if (subscriptionCancellationScheduled(obj)) {
        return {
          type: 'revoke',
          sourceRef: subscriptionId,
          planId: 'ultra',
          ultraOnly: true,
          reason: obj.cancel_at_period_end === true
            ? 'subscription_cancel_at_period_end'
            : 'subscription_canceled_scheduled',
        }
      }

      const endsAt = subscriptionPeriodEndIso(obj)
      if (!endsAt) return { type: 'ignore', reason: 'missing_period_end' }

      if (status === 'active' || status === 'trialing' || status === 'past_due') {
        const baseMetadata = {
          stripe_event_id: event.id,
          subscription_status: status ?? '',
          customer: asString(obj.customer) ?? '',
        }
        if (event.type === 'customer.subscription.created') {
          return {
            type: 'grant',
            planId: 'ultra',
            sourceRef: subscriptionId,
            endsAt,
            metadata: {
              ...baseMetadata,
              subscription_id: subscriptionId,
            },
          }
        }
        return {
          type: 'renew',
          planId: 'ultra',
          sourceRef: subscriptionId,
          endsAt,
          metadata: baseMetadata,
          insertIfMissing: false,
        }
      }

      return { type: 'ignore', reason: `subscription_status_${status ?? 'unknown'}` }
    }

    case 'customer.subscription.deleted': {
      const subscriptionId = asString(obj.id)
      if (!subscriptionId) return { type: 'ignore', reason: 'missing_subscription_id' }
      // Brief: cancel Ultra immediately; Flow persists.
      return {
        type: 'revoke',
        sourceRef: subscriptionId,
        planId: 'ultra',
        ultraOnly: true,
        reason: 'subscription_deleted',
      }
    }

    case 'invoice.payment_failed': {
      const subscriptionId = asString(obj.subscription)
      if (!subscriptionId) return { type: 'ignore', reason: 'invoice_without_subscription' }
      return {
        type: 'revoke',
        sourceRef: subscriptionId,
        planId: 'ultra',
        ultraOnly: true,
        reason: 'invoice_payment_failed',
      }
    }

    case 'charge.refunded': {
      const paymentIntent = asString(obj.payment_intent)
      const chargeId = asString(obj.id)
      const refunded = obj.refunded === true
      const amount = typeof obj.amount === 'number' ? obj.amount : null
      const amountRefunded =
        typeof obj.amount_refunded === 'number' ? obj.amount_refunded : null
      const fullyRefunded =
        refunded ||
        (amount !== null &&
          amountRefunded !== null &&
          amount > 0 &&
          amountRefunded >= amount)
      if (!fullyRefunded) {
        return { type: 'ignore', reason: 'partial_refund_no_revoke' }
      }
      const sourceRef = paymentIntent ?? chargeId
      const invoice = asString(obj.invoice)
      // Subscription invoice refund → Ultra access ends. Flow one-time has no invoice.
      if (invoice) {
        return {
          type: 'revoke',
          planId: 'ultra',
          ultraOnly: true,
          reason: 'charge_refunded',
        }
      }
      if (!sourceRef) return { type: 'ignore', reason: 'refund_without_ref' }
      // Flow lifetime until full refund; matching source_ref (payment_intent).
      return {
        type: 'revoke',
        sourceRef,
        reason: 'charge_refunded',
      }
    }

    case 'checkout.session.expired':
    case 'payment_intent.payment_failed':
      return { type: 'ignore', reason: 'failed_or_expired_no_grant' }

    default:
      return { type: 'ignore', reason: `unhandled_${event.type}` }
  }
}
