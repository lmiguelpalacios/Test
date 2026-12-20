/** Shared Stripe subscription shape checks (webhook payload + live API). */

export function asSubscriptionId(
  value: unknown,
): string | null {
  return typeof value === 'string' && value.startsWith('sub_') ? value : null
}

export function unixToIso(value: unknown): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return new Date(value * 1000).toISOString()
}

/** Portal cancel often keeps `status: active` with `canceled_at` / `cancel_at` set. */
export function subscriptionCancellationScheduled(
  obj: Record<string, unknown>,
): boolean {
  if (obj.cancel_at_period_end === true) return true
  if (typeof obj.canceled_at === 'number' && Number.isFinite(obj.canceled_at)) {
    return true
  }
  return false
}

export function subscriptionTerminalStatus(status: string | null): boolean {
  return (
    status === 'canceled' ||
    status === 'unpaid' ||
    status === 'incomplete_expired'
  )
}

export function subscriptionPeriodEndIso(
  obj: Record<string, unknown>,
): string | null {
  const top = unixToIso(obj.current_period_end)
  if (top) return top
  const items = obj.items as
    | { data?: Array<{ current_period_end?: number }> }
    | undefined
  const itemEnd = items?.data?.[0]?.current_period_end
  return unixToIso(itemEnd)
}

export function ultraRevokeReasonFromSubscription(
  obj: Record<string, unknown>,
  status: string | null,
): string {
  if (subscriptionTerminalStatus(status)) {
    return `subscription_${status}`
  }
  if (obj.cancel_at_period_end === true) {
    return 'subscription_cancel_at_period_end'
  }
  return 'subscription_canceled_scheduled'
}