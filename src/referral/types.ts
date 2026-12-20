export type ReferralAttributionStatus =
  | 'pending'
  | 'rewarded'
  | 'revoked'
  | 'blocked'

export type ReferralAuditEventType =
  | 'code_created'
  | 'attributed'
  | 'attribute_rejected'
  | 'reward_granted'
  | 'reward_revoked'
  | 'reward_blocked'
  | 'ignored_renewal'
  | 'demo_simulated_purchase'
  | 'demo_simulated_refund'

export interface ReferralCodeRecord {
  userId: string
  code: string
  createdAt: string
}

export interface ReferralAttribution {
  referredUserId: string
  referrerUserId: string
  code: string
  attributedAt: string
  status: ReferralAttributionStatus
  qualifyingPlan: 'flow' | 'ultra' | null
  qualifyingSourceRef: string | null
  rewardEntitlementId: string | null
  rewardedAt: string | null
  revokedAt: string | null
}

export interface ReferralAuditEntry {
  id: string
  eventType: ReferralAuditEventType | string
  actorUserId: string | null
  referrerUserId: string | null
  referredUserId: string | null
  details: Record<string, unknown>
  createdAt: string
}

export interface ReferralStats {
  pending: number
  rewarded: number
  revokedOrBlocked: number
}

export interface ReferralDashboard {
  ok: boolean
  code: string | null
  stats: ReferralStats
  asReferred: {
    referrerUserId: string
    code: string
    status: ReferralAttributionStatus
    attributedAt: string
  } | null
  reason?: string
}

export type EnsureReferralCodeResult =
  | { ok: true; code: string }
  | { ok: false; reason: 'rpc_unavailable' | 'not_authenticated' }

export type ReferralAuditResult =
  | { ok: true; entries: ReferralAuditEntry[] }
  | { ok: false; reason: 'rpc_unavailable' }

export type AttributeResult =
  | {
      ok: true
      reason: 'attributed' | 'already_attributed'
      referrerUserId: string
      status: ReferralAttributionStatus
    }
  | {
      ok: false
      reason:
        | 'not_authenticated'
        | 'invalid_code'
        | 'unknown_code'
        | 'self_referral'
        | 'rpc_unavailable'
    }

export type RewardResult =
  | {
      ok: true
      reason: 'reward_granted'
      referrerUserId: string
      entitlementId: string
      endsAt: string
    }
  | {
      ok: false
      reason:
        | 'invalid_args'
        | 'ignored_renewal'
        | 'no_attribution'
        | 'already_rewarded'
        | 'blocked_or_revoked'
    }

export type RevokeResult =
  | {
      ok: true
      reason: 'reward_revoked'
      referrerUserId: string
      referredUserId: string
    }
  | {
      ok: false
      reason: 'invalid_args' | 'no_matching_reward' | 'already_revoked'
    }
