import { STRIPE_TEST_FLOW, STRIPE_TEST_ULTRA } from '../plans/plans'
import type { StripeCheckoutPlanId } from './types'

/** Public Test price IDs (not secrets). Env may override on the Worker. */
export const DEFAULT_STRIPE_PRICE_FLOW = STRIPE_TEST_FLOW.priceId
export const DEFAULT_STRIPE_PRICE_ULTRA = STRIPE_TEST_ULTRA.priceId

export function priceIdForPlan(
  planId: StripeCheckoutPlanId,
  prices: { flow: string; ultra: string },
): string {
  return planId === 'flow' ? prices.flow : prices.ultra
}

export function planIdForPriceId(
  priceId: string,
  prices: { flow: string; ultra: string },
): StripeCheckoutPlanId | null {
  if (priceId === prices.flow) return 'flow'
  if (priceId === prices.ultra) return 'ultra'
  return null
}

export function isCheckoutPlanId(value: string): value is StripeCheckoutPlanId {
  return value === 'flow' || value === 'ultra'
}
