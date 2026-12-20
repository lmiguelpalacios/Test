import type {
  ReferralAttribution,
  RewardResult,
  RevokeResult,
} from './types'

/**
 * Pure reward decision — mirrors try_complete_referral_reward.
 * Reward only on first successful Flow purchase OR Ultra subscribe;
 * never on renewals; never if already rewarded / revoked / blocked.
 */
export function decideReferralReward(options: {
  attribution: ReferralAttribution | null
  planId: 'flow' | 'ultra'
  sourceRef: string
  isRenewal: boolean
}): RewardResult | { ok: true; reason: 'would_grant'; referrerUserId: string } {
  const { attribution, planId, sourceRef, isRenewal } = options

  if (!sourceRef.trim() || (planId !== 'flow' && planId !== 'ultra')) {
    return { ok: false, reason: 'invalid_args' }
  }

  if (isRenewal) {
    return { ok: false, reason: 'ignored_renewal' }
  }

  if (!attribution) {
    return { ok: false, reason: 'no_attribution' }
  }

  if (attribution.status === 'rewarded') {
    return { ok: false, reason: 'already_rewarded' }
  }

  if (
    attribution.status === 'revoked' ||
    attribution.status === 'blocked'
  ) {
    return { ok: false, reason: 'blocked_or_revoked' }
  }

  // pending
  return {
    ok: true,
    reason: 'would_grant',
    referrerUserId: attribution.referrerUserId,
  }
}

/** Pure revoke decision — mirrors revoke_referral_reward_for_purchase. */
export function decideReferralRevoke(options: {
  attribution: ReferralAttribution | null
  sourceRef: string
}): RevokeResult | { ok: true; reason: 'would_revoke'; referrerUserId: string; referredUserId: string } {
  const ref = options.sourceRef.trim()
  if (!ref) return { ok: false, reason: 'invalid_args' }

  const attribution = options.attribution
  if (!attribution || attribution.qualifyingSourceRef !== ref) {
    return { ok: false, reason: 'no_matching_reward' }
  }

  if (attribution.status === 'revoked') {
    return { ok: false, reason: 'already_revoked' }
  }

  return {
    ok: true,
    reason: 'would_revoke',
    referrerUserId: attribution.referrerUserId,
    referredUserId: attribution.referredUserId,
  }
}

/** Reject self-referral and empty/unknown codes (attribution gate). */
export function decideAttribution(options: {
  code: string
  callerUserId: string
  codeOwnerUserId: string | null
  existing: ReferralAttribution | null
}):
  | {
      ok: true
      reason: 'attributed' | 'already_attributed'
      referrerUserId: string
    }
  | {
      ok: false
      reason: 'invalid_code' | 'unknown_code' | 'self_referral'
    } {
  const code = options.code.trim().toUpperCase()
  if (!code) return { ok: false, reason: 'invalid_code' }
  if (!options.codeOwnerUserId) return { ok: false, reason: 'unknown_code' }
  if (options.codeOwnerUserId === options.callerUserId) {
    return { ok: false, reason: 'self_referral' }
  }
  if (options.existing) {
    return {
      ok: true,
      reason: 'already_attributed',
      referrerUserId: options.existing.referrerUserId,
    }
  }
  return {
    ok: true,
    reason: 'attributed',
    referrerUserId: options.codeOwnerUserId,
  }
}

/** Whether a Stripe entitlement action should attempt a referral reward. */
export function shouldAttemptReferralReward(options: {
  actionType: 'grant' | 'renew' | 'revoke' | 'ignore'
  applied: boolean
  planId?: 'flow' | 'ultra'
}): boolean {
  return (
    options.actionType === 'grant' &&
    options.applied === true &&
    (options.planId === 'flow' || options.planId === 'ultra')
  )
}

/** Whether a Stripe revoke should attempt referral reward revocation.
 * Only charge refunds revoke the reward. Portal cancel / payment_failed
 * (PR #32) must not strip referral Ultra.
 */
export function shouldAttemptReferralRevoke(options: {
  actionType: 'grant' | 'renew' | 'revoke' | 'ignore'
  applied: boolean
  sourceRef?: string
  reason?: string
}): boolean {
  return (
    options.actionType === 'revoke' &&
    options.applied === true &&
    Boolean(options.sourceRef?.trim()) &&
    options.reason === 'charge_refunded'
  )
}
