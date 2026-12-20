import type { EntitlementGrant } from '../entitlements'
import { addMonthsUtc } from '../testGroups/duration'

/** Fixed Ultra window for a successful private referral reward (not Stripe). */
export const REFERRAL_ULTRA_MONTHS = 1

export function referralUltraEndsAt(
  startsAt: Date | string,
  months: number = REFERRAL_ULTRA_MONTHS,
): Date {
  const start = typeof startsAt === 'string' ? new Date(startsAt) : startsAt
  return addMonthsUtc(start, months)
}

/** Build a personal Ultra grant row for a referral reward. */
export function buildReferralUltraGrant(options: {
  id: string
  referrerUserId: string
  referredUserId: string
  startsAt: string
  endsAt: string
  qualifyingPlan: 'flow' | 'ultra'
  qualifyingSourceRef: string
  code: string
}): EntitlementGrant {
  return {
    id: options.id,
    planId: 'ultra',
    source: 'referral',
    sourceRef: options.referredUserId,
    organizationId: null,
    startsAt: options.startsAt,
    endsAt: options.endsAt,
    revokedAt: null,
    userId: options.referrerUserId,
  }
}
