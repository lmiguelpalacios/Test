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

/**
 * Whether a Stripe entitlement action should attempt a referral reward.
 * Do not gate on `applied`: Stripe retries after a later RPC failure see
 * `already_granted` (`applied: false`) and must still call the reward RPC.
 * Renewals and non-qualifying events never reward.
 */
export function shouldAttemptReferralReward(options: {
  actionType: 'grant' | 'renew' | 'revoke' | 'ignore'
  planId?: 'flow' | 'ultra'
  applyDetail?: string
}): boolean {
  if (options.actionType !== 'grant') return false
  if (options.planId !== 'flow' && options.planId !== 'ultra') return false
  if (options.applyDetail === 'grant_blocked_prior_revoke') return false
  return true
}

/** Whether a Stripe revoke should attempt referral reward revocation.
 * Only charge refunds revoke the reward. Portal cancel / payment_failed
 * (PR #32) must not strip referral Ultra.
 * Do not gate on `applied`: after a portal cancel the referred user may
 * already have no active Stripe grant when the original charge is refunded.
 */
export function shouldAttemptReferralRevoke(options: {
  actionType: 'grant' | 'renew' | 'revoke' | 'ignore'
  reason?: string
}): boolean {
  return (
    options.actionType === 'revoke' && options.reason === 'charge_refunded'
  )
}

/** Exact ok:true reasons from try_complete_referral_reward. */
export const REFERRAL_REWARD_OK_TRUE_REASONS = ['reward_granted'] as const

/** Exact ok:false reasons from try_complete_referral_reward. */
export const REFERRAL_REWARD_OK_FALSE_REASONS = [
  'invalid_args',
  'ignored_renewal',
  'no_attribution',
  'already_rewarded',
  'blocked_or_revoked',
] as const

/** Exact ok:true reasons from revoke_referral_reward_for_purchase. */
export const REFERRAL_REVOKE_OK_TRUE_REASONS = ['reward_revoked'] as const

/** Exact ok:false reasons from revoke_referral_reward_for_purchase. */
export const REFERRAL_REVOKE_OK_FALSE_REASONS = [
  'invalid_args',
  'no_matching_reward',
  'already_revoked',
] as const

export type ReferralRpcClassification = {
  technical: boolean
  ok: boolean
  detail: string
}

function reasonIn(
  reason: string,
  allowed: readonly string[],
): boolean {
  return allowed.includes(reason)
}

/**
 * Classify a referral RPC HTTP/payload result.
 * HTTP failures, network errors, and unknown/invalid payloads are technical
 * (webhook must 503 + mark failed). Known SQL business reasons may proceed.
 * Requires boolean `ok` paired exactly with the SQL reason.
 */
export function classifyReferralRpcResult(options: {
  httpOk: boolean
  status: number
  body: Record<string, unknown> | null
  kind: 'reward' | 'revoke'
}): ReferralRpcClassification {
  if (!options.httpOk || !options.body) {
    return {
      technical: true,
      ok: false,
      detail:
        options.status === 0
          ? 'referral_rpc_network_error'
          : options.status === 404 || options.status === 503
            ? 'referral_rpc_unavailable'
            : `referral_${options.kind}_http_${options.status}`,
    }
  }

  if (typeof options.body.ok !== 'boolean') {
    return {
      technical: true,
      ok: false,
      detail: 'referral_rpc_invalid_payload',
    }
  }

  const reason =
    typeof options.body.reason === 'string' ? options.body.reason.trim() : ''
  if (!reason) {
    return {
      technical: true,
      ok: false,
      detail: 'referral_rpc_invalid_payload',
    }
  }

  const okTrue =
    options.kind === 'reward'
      ? REFERRAL_REWARD_OK_TRUE_REASONS
      : REFERRAL_REVOKE_OK_TRUE_REASONS
  const okFalse =
    options.kind === 'reward'
      ? REFERRAL_REWARD_OK_FALSE_REASONS
      : REFERRAL_REVOKE_OK_FALSE_REASONS

  if (options.body.ok === true) {
    if (!reasonIn(reason, okTrue)) {
      return {
        technical: true,
        ok: false,
        detail: 'referral_rpc_contradictory_payload',
      }
    }
    return { technical: false, ok: true, detail: reason }
  }

  if (!reasonIn(reason, okFalse)) {
    return {
      technical: true,
      ok: false,
      detail: reasonIn(reason, okTrue)
        ? 'referral_rpc_contradictory_payload'
        : 'referral_rpc_unknown_reason',
    }
  }

  return { technical: false, ok: false, detail: reason }
}
