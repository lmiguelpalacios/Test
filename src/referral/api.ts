import type { DataBackendMode } from '../supabase/env'
import { getSupabaseClient } from '../supabase/client'
import {
  attributeDemoReferral,
  completeDemoReferralReward,
  ensureDemoReferralCode,
  getDemoReferralDashboard,
  readDemoReferralAudit,
  revokeDemoReferralReward,
  simulateDemoFriendPurchase,
  simulateDemoFriendRefund,
} from './localStore'
import type {
  AttributeResult,
  ReferralAuditEntry,
  ReferralAttributionStatus,
  ReferralDashboard,
  RewardResult,
  RevokeResult,
} from './types'

function parseStatus(value: unknown): ReferralAttributionStatus | null {
  if (
    value === 'pending' ||
    value === 'rewarded' ||
    value === 'revoked' ||
    value === 'blocked'
  ) {
    return value
  }
  return null
}

export async function ensureReferralCode(options: {
  mode: DataBackendMode
  userId?: string | null
}): Promise<string | null> {
  if (options.mode === 'local') {
    return ensureDemoReferralCode(options.userId)
  }
  const client = getSupabaseClient()
  if (!client) return ensureDemoReferralCode(options.userId)
  const { data, error } = await client.rpc('ensure_my_referral_code')
  if (error || typeof data !== 'string') {
    // Migration not applied — demo fallback so Preview does not crash.
    return ensureDemoReferralCode(options.userId)
  }
  return data
}

export async function attributeReferral(options: {
  mode: DataBackendMode
  code: string
  userId?: string | null
}): Promise<AttributeResult> {
  if (options.mode === 'local') {
    return attributeDemoReferral(options.code, options.userId)
  }
  const client = getSupabaseClient()
  if (!client) {
    return attributeDemoReferral(options.code, options.userId)
  }
  const { data, error } = await client.rpc('attribute_referral', {
    p_code: options.code,
  })
  if (error || !data || typeof data !== 'object') {
    return { ok: false, reason: 'rpc_unavailable' }
  }
  const payload = data as Record<string, unknown>
  if (payload.ok === true) {
    const status = parseStatus(payload.status) ?? 'pending'
    return {
      ok: true,
      reason:
        payload.reason === 'already_attributed'
          ? 'already_attributed'
          : 'attributed',
      referrerUserId:
        typeof payload.referrer_user_id === 'string'
          ? payload.referrer_user_id
          : '',
      status,
    }
  }
  const reason = payload.reason
  if (
    reason === 'not_authenticated' ||
    reason === 'invalid_code' ||
    reason === 'unknown_code' ||
    reason === 'self_referral'
  ) {
    return { ok: false, reason }
  }
  return { ok: false, reason: 'rpc_unavailable' }
}

export async function fetchReferralDashboard(options: {
  mode: DataBackendMode
  userId?: string | null
}): Promise<ReferralDashboard> {
  if (options.mode === 'local') {
    return getDemoReferralDashboard(options.userId)
  }
  const client = getSupabaseClient()
  if (!client) return getDemoReferralDashboard(options.userId)

  // Ensure code exists first so dashboard always has a share link.
  await ensureReferralCode(options)

  const { data, error } = await client.rpc('get_my_referral_dashboard')
  if (error || !data || typeof data !== 'object') {
    return getDemoReferralDashboard(options.userId)
  }
  const payload = data as Record<string, unknown>
  if (payload.ok !== true) {
    return getDemoReferralDashboard(options.userId)
  }
  const statsRaw =
    payload.stats && typeof payload.stats === 'object'
      ? (payload.stats as Record<string, unknown>)
      : {}
  const asReferredRaw =
    payload.as_referred && typeof payload.as_referred === 'object'
      ? (payload.as_referred as Record<string, unknown>)
      : null

  return {
    ok: true,
    code: typeof payload.code === 'string' ? payload.code : null,
    stats: {
      pending: typeof statsRaw.pending === 'number' ? statsRaw.pending : 0,
      rewarded: typeof statsRaw.rewarded === 'number' ? statsRaw.rewarded : 0,
      revokedOrBlocked:
        typeof statsRaw.revoked_or_blocked === 'number'
          ? statsRaw.revoked_or_blocked
          : 0,
    },
    asReferred:
      asReferredRaw &&
      typeof asReferredRaw.referrer_user_id === 'string' &&
      typeof asReferredRaw.code === 'string' &&
      parseStatus(asReferredRaw.status) &&
      typeof asReferredRaw.attributed_at === 'string'
        ? {
            referrerUserId: asReferredRaw.referrer_user_id,
            code: asReferredRaw.code,
            status: parseStatus(asReferredRaw.status)!,
            attributedAt: asReferredRaw.attributed_at,
          }
        : null,
  }
}

export async function fetchReferralAudit(options: {
  mode: DataBackendMode
  userId?: string | null
}): Promise<ReferralAuditEntry[]> {
  if (options.mode === 'local') {
    return readDemoReferralAudit(options.userId)
  }
  const client = getSupabaseClient()
  if (!client || !options.userId) {
    return readDemoReferralAudit(options.userId)
  }
  const { data, error } = await client
    .from('referral_audit_log')
    .select('*')
    .or(
      `actor_user_id.eq.${options.userId},referrer_user_id.eq.${options.userId},referred_user_id.eq.${options.userId}`,
    )
    .order('created_at', { ascending: false })
    .limit(40)

  if (error || !Array.isArray(data)) {
    return readDemoReferralAudit(options.userId)
  }

  return data.map((row) => {
    const record = row as Record<string, unknown>
    return {
      id: typeof record.id === 'string' ? record.id : crypto.randomUUID(),
      eventType:
        typeof record.event_type === 'string' ? record.event_type : 'unknown',
      actorUserId:
        typeof record.actor_user_id === 'string' ? record.actor_user_id : null,
      referrerUserId:
        typeof record.referrer_user_id === 'string'
          ? record.referrer_user_id
          : null,
      referredUserId:
        typeof record.referred_user_id === 'string'
          ? record.referred_user_id
          : null,
      details:
        record.details && typeof record.details === 'object'
          ? (record.details as Record<string, unknown>)
          : {},
      createdAt:
        typeof record.created_at === 'string'
          ? record.created_at
          : new Date().toISOString(),
    }
  })
}

/** Demo/Preview QA helpers — no-ops online (webhook path handles real rewards). */
export function demoSimulateFriendPurchase(
  userId?: string | null,
  planId: 'flow' | 'ultra' = 'flow',
): RewardResult {
  return simulateDemoFriendPurchase(userId, planId)
}

export function demoSimulateFriendRefund(
  userId?: string | null,
): RevokeResult {
  return simulateDemoFriendRefund(userId)
}

/** Used by unit tests / local Stripe simulation paths. */
export function applyLocalReferralGrant(options: {
  referredUserId: string
  planId: 'flow' | 'ultra'
  sourceRef: string
  isRenewal?: boolean
}): RewardResult {
  return completeDemoReferralReward(options)
}

export function applyLocalReferralRevoke(sourceRef: string): RevokeResult {
  return revokeDemoReferralReward(sourceRef)
}
