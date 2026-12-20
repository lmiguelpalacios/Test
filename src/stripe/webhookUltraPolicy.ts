import type { EntitlementAction } from './entitlementMap'
import { asSubscriptionId } from './subscriptionState'

/** Ultra subscription actions that can grant or extend access without live Stripe confirmation. */
export function isUltraAccessGrantingAction(action: EntitlementAction): boolean {
  if (action.type === 'grant' && action.planId === 'ultra') {
    return action.sourceRef.startsWith('sub_')
  }
  if (action.type === 'renew' && action.planId === 'ultra') {
    return action.sourceRef.startsWith('sub_')
  }
  return false
}

export function isScheduledCancellationUltraRevoke(
  action: EntitlementAction,
): boolean {
  if (action.type !== 'revoke' || !action.ultraOnly || action.planId !== 'ultra') {
    return false
  }
  return (
    action.reason === 'subscription_cancel_at_period_end' ||
    action.reason === 'subscription_canceled_scheduled'
  )
}

export function isDefiniteUltraRevokeWithoutLiveConfirm(
  action: EntitlementAction,
  stripeEventType?: string,
): boolean {
  if (action.type !== 'revoke' || !action.ultraOnly || action.planId !== 'ultra') {
    return false
  }
  if (stripeEventType === 'customer.subscription.deleted') return true
  if (action.reason === 'subscription_deleted') return true
  return (
    action.reason === 'subscription_canceled' ||
    action.reason === 'subscription_unpaid' ||
    action.reason === 'subscription_incomplete_expired'
  )
}

/** When Stripe live GET fails, abort before apply so grant/renew cannot proceed fail-open. */
export function shouldAbortOnLiveLookupFailure(
  subscriptionId: string | null,
  action: EntitlementAction,
  stripeEventType?: string,
): boolean {
  if (!subscriptionId) return false
  if (isUltraAccessGrantingAction(action)) return true
  if (isScheduledCancellationUltraRevoke(action)) {
    if (stripeEventType === 'customer.subscription.deleted') return false
    return true
  }
  if (isDefiniteUltraRevokeWithoutLiveConfirm(action, stripeEventType)) {
    return false
  }
  return false
}

export function liveSubscriptionMatchesRequest(
  requestedSubscriptionId: string,
  liveSubscription: Record<string, unknown>,
): boolean {
  const liveId = asSubscriptionId(liveSubscription.id)
  return liveId === requestedSubscriptionId
}