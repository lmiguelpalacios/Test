import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { resolveEffectivePlan, type EntitlementGrant } from '../entitlements'
import {
  buildReferralShareUrl,
  captureReferralCodeFromSearch,
  clearPendingReferralCode,
  normalizeReferralCode,
  readPendingReferralCode,
  setReferralCaptureStorage,
} from './capture'
import {
  REFERRAL_ULTRA_MONTHS,
  buildReferralUltraGrant,
  referralUltraEndsAt,
} from './duration'
import {
  DEMO_FRIEND_CODE,
  attributeDemoReferral,
  completeDemoReferralReward,
  ensureDemoReferralCode,
  getDemoReferralDashboard,
  revokeDemoReferralReward,
  setDemoReferralStorage,
  simulateDemoFriendPurchase,
  simulateDemoFriendRefund,
} from './localStore'
import {
  classifyReferralRpcResult,
  decideAttribution,
  decideReferralReward,
  decideReferralRevoke,
  shouldAttemptReferralReward,
  shouldAttemptReferralRevoke,
} from './rules'
import type { ReferralAttribution } from './types'
import {
  readDemoEntitlementGrants,
  setDemoTestGroupStorage,
  writeDemoEntitlementGrants,
} from '../testGroups/localStore'

function createMemoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear() {
      map.clear()
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null
    },
    key(index: number) {
      return [...map.keys()][index] ?? null
    },
    removeItem(key: string) {
      map.delete(key)
    },
    setItem(key: string, value: string) {
      map.set(key, value)
    },
  }
}

function pendingAttribution(
  overrides: Partial<ReferralAttribution> = {},
): ReferralAttribution {
  return {
    referredUserId: 'friend-1',
    referrerUserId: 'me',
    code: 'ABCDEF12',
    attributedAt: '2026-01-01T00:00:00.000Z',
    status: 'pending',
    qualifyingPlan: null,
    qualifyingSourceRef: null,
    rewardEntitlementId: null,
    rewardedAt: null,
    revokedAt: null,
    ...overrides,
  }
}

describe('referral duration', () => {
  it('grants exactly one month of Ultra', () => {
    expect(REFERRAL_ULTRA_MONTHS).toBe(1)
    const start = new Date('2026-01-15T12:00:00.000Z')
    expect(referralUltraEndsAt(start).toISOString()).toBe(
      '2026-02-15T12:00:00.000Z',
    )
  })

  it('builds a source=referral Ultra entitlement', () => {
    const grant = buildReferralUltraGrant({
      id: 'ref-1',
      referrerUserId: 'me',
      referredUserId: 'friend',
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2026-02-01T00:00:00.000Z',
      qualifyingPlan: 'flow',
      qualifyingSourceRef: 'pi_test',
      code: 'ABCDEF12',
    })
    expect(grant.source).toBe('referral')
    expect(grant.planId).toBe('ultra')
    expect(grant.sourceRef).toBe('friend')
    expect(grant.endsAt).toBe('2026-02-01T00:00:00.000Z')
  })
})

describe('referral reward rules', () => {
  it('rewards only pending attributions on first Flow/Ultra success', () => {
    const decision = decideReferralReward({
      attribution: pendingAttribution(),
      planId: 'flow',
      sourceRef: 'pi_1',
      isRenewal: false,
    })
    expect(decision).toEqual({
      ok: true,
      reason: 'would_grant',
      referrerUserId: 'me',
    })
  })

  it('never rewards Ultra renewals', () => {
    expect(
      decideReferralReward({
        attribution: pendingAttribution(),
        planId: 'ultra',
        sourceRef: 'sub_1',
        isRenewal: true,
      }),
    ).toEqual({ ok: false, reason: 'ignored_renewal' })
  })

  it('blocks re-reward after revoke', () => {
    expect(
      decideReferralReward({
        attribution: pendingAttribution({ status: 'revoked' }),
        planId: 'flow',
        sourceRef: 'pi_2',
        isRenewal: false,
      }),
    ).toEqual({ ok: false, reason: 'blocked_or_revoked' })
  })

  it('allows one successful referral per person only', () => {
    expect(
      decideReferralReward({
        attribution: pendingAttribution({ status: 'rewarded' }),
        planId: 'ultra',
        sourceRef: 'sub_2',
        isRenewal: false,
      }),
    ).toEqual({ ok: false, reason: 'already_rewarded' })
  })

  it('revokes by qualifying Stripe source_ref', () => {
    expect(
      decideReferralRevoke({
        attribution: pendingAttribution({
          status: 'rewarded',
          qualifyingSourceRef: 'pi_1',
        }),
        sourceRef: 'pi_1',
      }),
    ).toEqual({
      ok: true,
      reason: 'would_revoke',
      referrerUserId: 'me',
      referredUserId: 'friend-1',
    })
  })
})

describe('attribution gates', () => {
  it('rejects self-referral', () => {
    expect(
      decideAttribution({
        code: 'ABCDEF12',
        callerUserId: 'me',
        codeOwnerUserId: 'me',
        existing: null,
      }),
    ).toEqual({ ok: false, reason: 'self_referral' })
  })

  it('rejects unknown codes', () => {
    expect(
      decideAttribution({
        code: 'NOSUCH01',
        callerUserId: 'me',
        codeOwnerUserId: null,
        existing: null,
      }),
    ).toEqual({ ok: false, reason: 'unknown_code' })
  })
})

describe('stripe webhook referral hooks', () => {
  it('attempts reward on grants even when entitlement apply is a retry', () => {
    expect(
      shouldAttemptReferralReward({
        actionType: 'grant',
        planId: 'flow',
        applyDetail: 'already_granted',
      }),
    ).toBe(true)
    expect(
      shouldAttemptReferralReward({
        actionType: 'renew',
        planId: 'ultra',
      }),
    ).toBe(false)
    expect(
      shouldAttemptReferralReward({
        actionType: 'grant',
        planId: 'ultra',
        applyDetail: 'grant_blocked_prior_revoke',
      }),
    ).toBe(false)
    expect(
      shouldAttemptReferralRevoke({
        actionType: 'revoke',
        reason: 'charge_refunded',
      }),
    ).toBe(true)
    expect(
      shouldAttemptReferralRevoke({
        actionType: 'revoke',
        reason: 'subscription_deleted',
      }),
    ).toBe(false)
    expect(
      shouldAttemptReferralRevoke({
        actionType: 'revoke',
        reason: 'subscription_canceled_scheduled',
      }),
    ).toBe(false)
  })

  it('classifies known SQL business reasons separately from technical RPC failures', () => {
    expect(
      classifyReferralRpcResult({
        httpOk: true,
        status: 200,
        body: { ok: false, reason: 'already_rewarded' },
        kind: 'reward',
      }),
    ).toEqual({ technical: false, ok: false, detail: 'already_rewarded' })
    expect(
      classifyReferralRpcResult({
        httpOk: true,
        status: 200,
        body: { ok: true, reason: 'reward_granted' },
        kind: 'reward',
      }),
    ).toEqual({ technical: false, ok: true, detail: 'reward_granted' })
    expect(
      classifyReferralRpcResult({
        httpOk: false,
        status: 404,
        body: null,
        kind: 'reward',
      }).technical,
    ).toBe(true)
    expect(
      classifyReferralRpcResult({
        httpOk: true,
        status: 200,
        body: { ok: false, reason: 'mystery' },
        kind: 'revoke',
      }),
    ).toEqual({
      technical: true,
      ok: false,
      detail: 'referral_rpc_unknown_reason',
    })
  })

  it('rejects missing, non-boolean, or contradictory ok+reason pairs as technical', () => {
    expect(
      classifyReferralRpcResult({
        httpOk: true,
        status: 200,
        body: { reason: 'reward_granted' },
        kind: 'reward',
      }),
    ).toEqual({
      technical: true,
      ok: false,
      detail: 'referral_rpc_invalid_payload',
    })
    expect(
      classifyReferralRpcResult({
        httpOk: true,
        status: 200,
        body: { ok: 'true', reason: 'reward_granted' },
        kind: 'reward',
      }),
    ).toEqual({
      technical: true,
      ok: false,
      detail: 'referral_rpc_invalid_payload',
    })
    expect(
      classifyReferralRpcResult({
        httpOk: true,
        status: 200,
        body: { ok: false, reason: 'reward_granted' },
        kind: 'reward',
      }),
    ).toEqual({
      technical: true,
      ok: false,
      detail: 'referral_rpc_contradictory_payload',
    })
    expect(
      classifyReferralRpcResult({
        httpOk: true,
        status: 200,
        body: { ok: true, reason: 'already_rewarded' },
        kind: 'reward',
      }),
    ).toEqual({
      technical: true,
      ok: false,
      detail: 'referral_rpc_contradictory_payload',
    })
    expect(
      classifyReferralRpcResult({
        httpOk: true,
        status: 200,
        body: { ok: true, reason: 'no_matching_reward' },
        kind: 'revoke',
      }),
    ).toEqual({
      technical: true,
      ok: false,
      detail: 'referral_rpc_contradictory_payload',
    })
    expect(
      classifyReferralRpcResult({
        httpOk: true,
        status: 200,
        body: { ok: false, reason: 'reward_revoked' },
        kind: 'revoke',
      }),
    ).toEqual({
      technical: true,
      ok: false,
      detail: 'referral_rpc_contradictory_payload',
    })
  })
})

describe('referral capture + share link', () => {
  beforeEach(() => {
    setReferralCaptureStorage(createMemoryStorage())
  })
  afterEach(() => {
    setReferralCaptureStorage(null)
  })

  it('normalizes and stores ?ref= codes', () => {
    expect(normalizeReferralCode(' ab12cd34 ')).toBe('AB12CD34')
    expect(captureReferralCodeFromSearch('?ref=freund01&x=1')).toBe('FREUND01')
    expect(readPendingReferralCode()).toBe('FREUND01')
    clearPendingReferralCode()
    expect(readPendingReferralCode()).toBeNull()
  })

  it('builds share URLs on /empfehlung', () => {
    expect(buildReferralShareUrl('https://fibuflow.cloud/', 'ABCDEF12')).toBe(
      'https://fibuflow.cloud/empfehlung?ref=ABCDEF12',
    )
  })
})

describe('demo referral store', () => {
  beforeEach(() => {
    const storage = createMemoryStorage()
    setDemoReferralStorage(storage)
    setDemoTestGroupStorage(storage)
    writeDemoEntitlementGrants([])
  })
  afterEach(() => {
    setDemoReferralStorage(null)
    setDemoTestGroupStorage(null)
  })

  it('creates a personal code and rejects self-referral', () => {
    const code = ensureDemoReferralCode('me')
    expect(code).toMatch(/^[A-Z0-9]{8}$/)
    expect(attributeDemoReferral(code, 'me')).toEqual({
      ok: false,
      reason: 'self_referral',
    })
  })

  it('attributes via seeded friend code without self-ref', () => {
    const result = attributeDemoReferral(DEMO_FRIEND_CODE, 'me')
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.reason).toBe('attributed')
      expect(result.status).toBe('pending')
    }
    const dash = getDemoReferralDashboard('me')
    expect(dash.asReferred?.code).toBe(DEMO_FRIEND_CODE)
  })

  it('rewards referrer Ultra on first Flow purchase; renewal ignored; refund revokes', () => {
    attributeDemoReferral(DEMO_FRIEND_CODE, 'friend-a')
    // Friend referred by FREUND01 owner — reward goes to demo friend referrer.
    // Instead simulate current user as referrer via QA helper:
    const purchase = simulateDemoFriendPurchase('me', 'flow')
    expect(purchase.ok).toBe(true)

    const grants = readDemoEntitlementGrants()
    const referralUltra = grants.find(
      (g) => g.source === 'referral' && g.planId === 'ultra' && !g.revokedAt,
    )
    expect(referralUltra).toBeTruthy()
    expect(referralUltra?.endsAt).toBeTruthy()

    const renewal = completeDemoReferralReward({
      referredUserId: 'someone',
      planId: 'ultra',
      sourceRef: 'sub_renew',
      isRenewal: true,
    })
    expect(renewal).toEqual({ ok: false, reason: 'ignored_renewal' })

    const refund = simulateDemoFriendRefund('me')
    expect(refund.ok).toBe(true)
    const after = readDemoEntitlementGrants().find(
      (g) => g.source === 'referral' && g.id === referralUltra!.id,
    )
    expect(after?.revokedAt).toBeTruthy()

    // Re-reward blocked
    const again = completeDemoReferralReward({
      referredUserId:
        refund.ok && 'referredUserId' in refund
          ? refund.referredUserId
          : 'x',
      planId: 'flow',
      sourceRef: 'pi_again',
    })
    expect(again).toEqual({ ok: false, reason: 'blocked_or_revoked' })
  })

  it('referral Ultra stacks as own entitlement source; Stripe Flow persists after expiry', () => {
    const now = new Date('2026-03-01T00:00:00.000Z')
    const flow: EntitlementGrant = {
      id: 'flow-1',
      planId: 'flow',
      source: 'stripe',
      sourceRef: 'pi_flow',
      organizationId: null,
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: null,
      revokedAt: null,
    }
    const referral = buildReferralUltraGrant({
      id: 'ref-1',
      referrerUserId: 'me',
      referredUserId: 'friend',
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2026-02-01T00:00:00.000Z',
      qualifyingPlan: 'flow',
      qualifyingSourceRef: 'pi_friend',
      code: 'ABCDEF12',
    })
    expect(resolveEffectivePlan([flow, referral], null, now)).toBe('flow')
    expect(
      resolveEffectivePlan(
        [flow, referral],
        null,
        new Date('2026-01-15T00:00:00.000Z'),
      ),
    ).toBe('ultra')
  })

  it('revokeDemoReferralReward matches qualifying source_ref', () => {
    attributeDemoReferral(DEMO_FRIEND_CODE, 'buyer')
    const rewarded = completeDemoReferralReward({
      referredUserId: 'buyer',
      planId: 'ultra',
      sourceRef: 'sub_first',
    })
    expect(rewarded.ok).toBe(true)
    expect(revokeDemoReferralReward('sub_first').ok).toBe(true)
    expect(revokeDemoReferralReward('sub_first')).toEqual({
      ok: false,
      reason: 'already_revoked',
    })
  })
})
