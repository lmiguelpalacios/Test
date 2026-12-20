import type { EntitlementAction } from './entitlementMap'
import {
  asSubscriptionId,
  subscriptionCancellationScheduled,
  subscriptionTerminalStatus,
  ultraRevokeReasonFromSubscription,
} from './subscriptionState'

function ultraActionSourceRef(action: EntitlementAction): string | null {
  if (action.type === 'ignore') return null
  if (action.type === 'revoke' && action.ultraOnly && action.planId === 'ultra') {
    return action.sourceRef ?? null
  }
  if (
    (action.type === 'grant' || action.type === 'renew') &&
    action.planId === 'ultra'
  ) {
    return action.sourceRef
  }
  return null
}

export type RefineUltraContext = {
  /** Stripe event type that produced the mapped action (e.g. customer.subscription.deleted). */
  stripeEventType?: string
}

function isSubscriptionDeletedEvent(context?: RefineUltraContext): boolean {
  return context?.stripeEventType === 'customer.subscription.deleted'
}

/**
 * Reconcile mapped action with authoritative subscription state (live Stripe GET).
 * Stale out-of-order payloads cannot grant/renew a canceled subscription.
 */
export function refineUltraActionWithLiveSubscription(
  action: EntitlementAction,
  liveSubscription: Record<string, unknown> | null,
  context?: RefineUltraContext,
): EntitlementAction {
  if (!liveSubscription) return action

  const liveId = asSubscriptionId(liveSubscription.id)
  if (!liveId) return action

  const sourceRef = ultraActionSourceRef(action)
  if (sourceRef && liveId && sourceRef !== liveId) {
    return { type: 'ignore', reason: 'live_subscription_id_mismatch' }
  }
  if (!sourceRef || sourceRef !== liveId) return action

  const status =
    typeof liveSubscription.status === 'string' ? liveSubscription.status : null

  if (
    action.type === 'revoke' &&
    action.ultraOnly &&
    action.planId === 'ultra'
  ) {
    if (
      action.reason === 'subscription_deleted' ||
      isSubscriptionDeletedEvent(context)
    ) {
      return action
    }
    if (
      !subscriptionTerminalStatus(status) &&
      !subscriptionCancellationScheduled(liveSubscription)
    ) {
      return { type: 'ignore', reason: 'stale_ultra_revoke_uncanceled' }
    }
    return action
  }

  if (subscriptionTerminalStatus(status)) {
    return {
      type: 'revoke',
      sourceRef: liveId,
      planId: 'ultra',
      ultraOnly: true,
      reason: ultraRevokeReasonFromSubscription(liveSubscription, status),
    }
  }

  if (subscriptionCancellationScheduled(liveSubscription)) {
    if (action.type === 'grant' || action.type === 'renew') {
      return {
        type: 'revoke',
        sourceRef: liveId,
        planId: 'ultra',
        ultraOnly: true,
        reason: ultraRevokeReasonFromSubscription(liveSubscription, status),
      }
    }
  }

  return action
}