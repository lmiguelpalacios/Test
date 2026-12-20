import type { EntitlementAction } from './entitlementMap'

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

/** When Stripe live GET fails, abort before apply so grant/renew cannot proceed fail-open. */
export function shouldAbortOnLiveLookupFailure(
  subscriptionId: string | null,
  action: EntitlementAction,
): boolean {
  return Boolean(subscriptionId && isUltraAccessGrantingAction(action))
}