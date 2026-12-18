import {
  upsertDemoEntitlementGrant,
  writeDemoEntitlementGrants,
  readDemoEntitlementGrants,
} from '../testGroups/localStore'
import {
  REFERRAL_ULTRA_MONTHS,
  buildReferralUltraGrant,
  referralUltraEndsAt,
} from './duration'
import type {
  AttributeResult,
  ReferralAttribution,
  ReferralAuditEntry,
  ReferralCodeRecord,
  ReferralDashboard,
  RewardResult,
  RevokeResult,
} from './types'

const CODES_KEY = 'fibuflow.demoReferralCodes'
const ATTR_KEY = 'fibuflow.demoReferralAttributions'
const AUDIT_KEY = 'fibuflow.demoReferralAudit'
const DEMO_USER_ID = 'demo-local-user'

/** Seeded friend code (not the demo user) so Preview can attribute without self-ref. */
export const DEMO_FRIEND_REFERRER_ID = 'demo-friend-referrer'
export const DEMO_FRIEND_CODE = 'FREUND01'

type KvStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

let storageOverride: KvStorage | null = null

export function setDemoReferralStorage(storage: KvStorage | null): void {
  storageOverride = storage
}

function getStorage(): KvStorage | null {
  if (storageOverride) return storageOverride
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage
    }
  } catch {
    /* ignore */
  }
  return null
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function readJson<T>(key: string, fallback: T): T {
  const storage = getStorage()
  if (!storage) return fallback
  return safeParse<T>(storage.getItem(key), fallback)
}

function writeJson(key: string, value: unknown): void {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.setItem(key, JSON.stringify(value))
  } catch {
    /* ignore */
  }
}

function appendAudit(
  entry: Omit<ReferralAuditEntry, 'id' | 'createdAt'> & {
    id?: string
    createdAt?: string
  },
): void {
  const now = entry.createdAt ?? new Date().toISOString()
  const full: ReferralAuditEntry = {
    id: entry.id ?? crypto.randomUUID(),
    eventType: entry.eventType,
    actorUserId: entry.actorUserId,
    referrerUserId: entry.referrerUserId,
    referredUserId: entry.referredUserId,
    details: entry.details,
    createdAt: now,
  }
  writeJson(AUDIT_KEY, [full, ...readJson<ReferralAuditEntry[]>(AUDIT_KEY, [])].slice(0, 100))
}

function generateCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 8; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)]!
  }
  return code
}

function ensureSeedFriendCode(): void {
  const codes = readJson<ReferralCodeRecord[]>(CODES_KEY, [])
  if (codes.some((item) => item.code === DEMO_FRIEND_CODE)) return
  codes.push({
    userId: DEMO_FRIEND_REFERRER_ID,
    code: DEMO_FRIEND_CODE,
    createdAt: '2026-01-01T00:00:00.000Z',
  })
  writeJson(CODES_KEY, codes)
}

export function demoReferralUserId(userId?: string | null): string {
  return userId?.trim() || DEMO_USER_ID
}

export function ensureDemoReferralCode(userId?: string | null): string {
  ensureSeedFriendCode()
  const uid = demoReferralUserId(userId)
  const codes = readJson<ReferralCodeRecord[]>(CODES_KEY, [])
  const existing = codes.find((item) => item.userId === uid)
  if (existing) return existing.code

  let code = generateCode()
  while (codes.some((item) => item.code === code)) {
    code = generateCode()
  }
  const record: ReferralCodeRecord = {
    userId: uid,
    code,
    createdAt: new Date().toISOString(),
  }
  writeJson(CODES_KEY, [...codes, record])
  appendAudit({
    eventType: 'code_created',
    actorUserId: uid,
    referrerUserId: uid,
    referredUserId: null,
    details: { code },
  })
  return code
}

export function findDemoCodeOwner(code: string): string | null {
  ensureSeedFriendCode()
  const normalized = code.trim().toUpperCase()
  const codes = readJson<ReferralCodeRecord[]>(CODES_KEY, [])
  return codes.find((item) => item.code === normalized)?.userId ?? null
}

export function attributeDemoReferral(
  code: string,
  userId?: string | null,
): AttributeResult {
  const uid = demoReferralUserId(userId)
  const normalized = code.trim().toUpperCase()
  if (!normalized) return { ok: false, reason: 'invalid_code' }

  const owner = findDemoCodeOwner(normalized)
  if (!owner) {
    appendAudit({
      eventType: 'attribute_rejected',
      actorUserId: uid,
      referrerUserId: null,
      referredUserId: uid,
      details: { code: normalized, reason: 'unknown_code' },
    })
    return { ok: false, reason: 'unknown_code' }
  }
  if (owner === uid) {
    appendAudit({
      eventType: 'attribute_rejected',
      actorUserId: uid,
      referrerUserId: owner,
      referredUserId: uid,
      details: { code: normalized, reason: 'self_referral' },
    })
    return { ok: false, reason: 'self_referral' }
  }

  const attributions = readJson<ReferralAttribution[]>(ATTR_KEY, [])
  const existing = attributions.find((item) => item.referredUserId === uid)
  if (existing) {
    return {
      ok: true,
      reason: 'already_attributed',
      referrerUserId: existing.referrerUserId,
      status: existing.status,
    }
  }

  const row: ReferralAttribution = {
    referredUserId: uid,
    referrerUserId: owner,
    code: normalized,
    attributedAt: new Date().toISOString(),
    status: 'pending',
    qualifyingPlan: null,
    qualifyingSourceRef: null,
    rewardEntitlementId: null,
    rewardedAt: null,
    revokedAt: null,
  }
  writeJson(ATTR_KEY, [...attributions, row])
  appendAudit({
    eventType: 'attributed',
    actorUserId: uid,
    referrerUserId: owner,
    referredUserId: uid,
    details: { code: normalized },
  })
  return {
    ok: true,
    reason: 'attributed',
    referrerUserId: owner,
    status: 'pending',
  }
}

export function getDemoReferralDashboard(
  userId?: string | null,
): ReferralDashboard {
  const uid = demoReferralUserId(userId)
  const code = ensureDemoReferralCode(uid)
  const attributions = readJson<ReferralAttribution[]>(ATTR_KEY, [])
  const asReferrer = attributions.filter((item) => item.referrerUserId === uid)
  const asReferred = attributions.find((item) => item.referredUserId === uid)

  return {
    ok: true,
    code,
    stats: {
      pending: asReferrer.filter((item) => item.status === 'pending').length,
      rewarded: asReferrer.filter((item) => item.status === 'rewarded').length,
      revokedOrBlocked: asReferrer.filter(
        (item) => item.status === 'revoked' || item.status === 'blocked',
      ).length,
    },
    asReferred: asReferred
      ? {
          referrerUserId: asReferred.referrerUserId,
          code: asReferred.code,
          status: asReferred.status,
          attributedAt: asReferred.attributedAt,
        }
      : null,
  }
}

export function readDemoReferralAudit(userId?: string | null): ReferralAuditEntry[] {
  const uid = demoReferralUserId(userId)
  return readJson<ReferralAuditEntry[]>(AUDIT_KEY, []).filter(
    (entry) =>
      entry.actorUserId === uid ||
      entry.referrerUserId === uid ||
      entry.referredUserId === uid,
  )
}

/** Complete a pending attribution for a referred user (Stripe grant path). */
export function completeDemoReferralReward(options: {
  referredUserId: string
  planId: 'flow' | 'ultra'
  sourceRef: string
  isRenewal?: boolean
  now?: Date
}): RewardResult {
  const now = options.now ?? new Date()
  if (options.isRenewal) {
    appendAudit({
      eventType: 'ignored_renewal',
      actorUserId: null,
      referrerUserId: null,
      referredUserId: options.referredUserId,
      details: {
        plan: options.planId,
        source_ref: options.sourceRef,
      },
      createdAt: now.toISOString(),
    })
    return { ok: false, reason: 'ignored_renewal' }
  }

  const attributions = readJson<ReferralAttribution[]>(ATTR_KEY, [])
  const index = attributions.findIndex(
    (item) => item.referredUserId === options.referredUserId,
  )
  if (index < 0) return { ok: false, reason: 'no_attribution' }
  const attr = attributions[index]!

  if (attr.status === 'rewarded') return { ok: false, reason: 'already_rewarded' }
  if (attr.status === 'revoked' || attr.status === 'blocked') {
    appendAudit({
      eventType: 'reward_blocked',
      actorUserId: null,
      referrerUserId: attr.referrerUserId,
      referredUserId: options.referredUserId,
      details: { status: attr.status, plan: options.planId },
      createdAt: now.toISOString(),
    })
    return { ok: false, reason: 'blocked_or_revoked' }
  }

  const startsAt = now.toISOString()
  const endsAt = referralUltraEndsAt(now).toISOString()
  const entitlementId = `ref-${attr.referredUserId}-${now.getTime()}`

  upsertDemoEntitlementGrant(
    buildReferralUltraGrant({
      id: entitlementId,
      referrerUserId: attr.referrerUserId,
      referredUserId: attr.referredUserId,
      startsAt,
      endsAt,
      qualifyingPlan: options.planId,
      qualifyingSourceRef: options.sourceRef,
      code: attr.code,
    }),
  )

  const next: ReferralAttribution = {
    ...attr,
    status: 'rewarded',
    qualifyingPlan: options.planId,
    qualifyingSourceRef: options.sourceRef,
    rewardEntitlementId: entitlementId,
    rewardedAt: startsAt,
  }
  const updated = [...attributions]
  updated[index] = next
  writeJson(ATTR_KEY, updated)

  appendAudit({
    eventType: 'reward_granted',
    actorUserId: null,
    referrerUserId: attr.referrerUserId,
    referredUserId: options.referredUserId,
    details: {
      plan: options.planId,
      source_ref: options.sourceRef,
      entitlement_id: entitlementId,
      ends_at: endsAt,
      ultra_months: REFERRAL_ULTRA_MONTHS,
    },
    createdAt: startsAt,
  })

  return {
    ok: true,
    reason: 'reward_granted',
    referrerUserId: attr.referrerUserId,
    entitlementId,
    endsAt,
  }
}

export function revokeDemoReferralReward(sourceRef: string): RevokeResult {
  const ref = sourceRef.trim()
  if (!ref) return { ok: false, reason: 'invalid_args' }

  const attributions = readJson<ReferralAttribution[]>(ATTR_KEY, [])
  const index = attributions.findIndex(
    (item) => item.qualifyingSourceRef === ref,
  )
  if (index < 0) return { ok: false, reason: 'no_matching_reward' }
  const attr = attributions[index]!
  if (attr.status === 'revoked') return { ok: false, reason: 'already_revoked' }

  const now = new Date().toISOString()
  writeDemoEntitlementGrants(
    readDemoEntitlementGrants().map((grant) => {
      if (
        grant.source === 'referral' &&
        grant.sourceRef === attr.referredUserId &&
        grant.planId === 'ultra' &&
        !grant.revokedAt
      ) {
        return { ...grant, revokedAt: now }
      }
      return grant
    }),
  )

  const updated = [...attributions]
  updated[index] = {
    ...attr,
    status: 'revoked',
    revokedAt: now,
  }
  writeJson(ATTR_KEY, updated)

  appendAudit({
    eventType: 'reward_revoked',
    actorUserId: null,
    referrerUserId: attr.referrerUserId,
    referredUserId: attr.referredUserId,
    details: { source_ref: ref, block_re_reward: true },
    createdAt: now,
  })

  return {
    ok: true,
    reason: 'reward_revoked',
    referrerUserId: attr.referrerUserId,
    referredUserId: attr.referredUserId,
  }
}

/**
 * Preview QA: invent a referred friend who just bought Flow, rewarding the
 * current demo user as referrer.
 */
export function simulateDemoFriendPurchase(
  referrerUserId?: string | null,
  planId: 'flow' | 'ultra' = 'flow',
): RewardResult {
  const referrer = demoReferralUserId(referrerUserId)
  const code = ensureDemoReferralCode(referrer)
  const friendId = `demo-referred-${crypto.randomUUID().slice(0, 8)}`
  const attributions = readJson<ReferralAttribution[]>(ATTR_KEY, [])
  attributions.push({
    referredUserId: friendId,
    referrerUserId: referrer,
    code,
    attributedAt: new Date().toISOString(),
    status: 'pending',
    qualifyingPlan: null,
    qualifyingSourceRef: null,
    rewardEntitlementId: null,
    rewardedAt: null,
    revokedAt: null,
  })
  writeJson(ATTR_KEY, attributions)

  appendAudit({
    eventType: 'demo_simulated_purchase',
    actorUserId: referrer,
    referrerUserId: referrer,
    referredUserId: friendId,
    details: { plan: planId },
  })

  return completeDemoReferralReward({
    referredUserId: friendId,
    planId,
    sourceRef: `demo_${planId}_${friendId}`,
  })
}

export function simulateDemoFriendRefund(
  referrerUserId?: string | null,
): RevokeResult {
  const referrer = demoReferralUserId(referrerUserId)
  const attributions = readJson<ReferralAttribution[]>(ATTR_KEY, [])
  const rewarded = [...attributions]
    .reverse()
    .find(
      (item) =>
        item.referrerUserId === referrer &&
        item.status === 'rewarded' &&
        item.qualifyingSourceRef,
    )
  if (!rewarded?.qualifyingSourceRef) {
    return { ok: false, reason: 'no_matching_reward' }
  }
  appendAudit({
    eventType: 'demo_simulated_refund',
    actorUserId: referrer,
    referrerUserId: referrer,
    referredUserId: rewarded.referredUserId,
    details: { source_ref: rewarded.qualifyingSourceRef },
  })
  return revokeDemoReferralReward(rewarded.qualifyingSourceRef)
}
