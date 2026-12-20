import { describe, expect, it } from 'vitest'
import { planHasFeature } from '../plans'
import {
  canOpenCatalogTask,
  claimCatalogTaskLocal,
  hasFullCatalogAccess,
  isEntitlementActive,
  planRank,
  resolveEffectivePlan,
  type EntitlementGrant,
} from './index'

function grant(
  partial: Partial<EntitlementGrant> & Pick<EntitlementGrant, 'planId' | 'source'>,
): EntitlementGrant {
  return {
    id: partial.id ?? 'g1',
    planId: partial.planId,
    source: partial.source,
    sourceRef: partial.sourceRef ?? null,
    organizationId: partial.organizationId ?? null,
    startsAt: partial.startsAt ?? '2020-01-01T00:00:00.000Z',
    endsAt: partial.endsAt ?? null,
    revokedAt: partial.revokedAt ?? null,
  }
}

describe('entitlement resolve', () => {
  it('ranks ultra above flow above free', () => {
    expect(planRank('ultra')).toBeGreaterThan(planRank('flow'))
    expect(planRank('flow')).toBeGreaterThan(planRank('free'))
    expect(hasFullCatalogAccess('free')).toBe(false)
    expect(hasFullCatalogAccess('flow')).toBe(true)
    expect(hasFullCatalogAccess('ultra')).toBe(true)
  })

  it('defaults to free without grants', () => {
    expect(resolveEffectivePlan([], null)).toBe('free')
  })

  it('picks highest active personal grant', () => {
    const grants = [
      grant({ id: 'a', planId: 'flow', source: 'stripe' }),
      grant({ id: 'b', planId: 'ultra', source: 'manual' }),
    ]
    expect(resolveEffectivePlan(grants, null)).toBe('ultra')
  })

  it('ignores expired and revoked grants', () => {
    const now = new Date('2026-06-01T00:00:00.000Z')
    const grants = [
      grant({
        planId: 'ultra',
        source: 'stripe',
        endsAt: '2026-01-01T00:00:00.000Z',
      }),
      grant({
        id: 'rev',
        planId: 'flow',
        source: 'manual',
        revokedAt: '2025-01-01T00:00:00.000Z',
      }),
    ]
    expect(resolveEffectivePlan(grants, null, now)).toBe('free')
    expect(isEntitlementActive(grants[0]!, now)).toBe(false)
  })

  it('includes org-scoped seats for the active org only', () => {
    const grants = [
      grant({
        planId: 'ultra',
        source: 'test_group',
        organizationId: 'org-a',
      }),
    ]
    expect(resolveEffectivePlan(grants, 'org-a')).toBe('ultra')
    expect(resolveEffectivePlan(grants, 'org-b')).toBe('free')
    expect(resolveEffectivePlan(grants, null)).toBe('free')
  })

  it('supports all entitlement sources in the model', () => {
    for (const source of ['stripe', 'referral', 'test_group', 'manual'] as const) {
      expect(
        resolveEffectivePlan(
          [grant({ planId: 'flow', source })],
          null,
        ),
      ).toBe('flow')
    }
  })
})

describe('free catalog limit', () => {
  it('allows any task when Flow or Ultra', () => {
    expect(canOpenCatalogTask('flow', { grundlagen: 'ex-1' }, 'grundlagen', 'ex-2')).toBe(
      true,
    )
    expect(canOpenCatalogTask('ultra', {}, 'grundlagen', 'ex-1')).toBe(true)
  })

  it('allows first Free open and same task again', () => {
    const first = claimCatalogTaskLocal('free', {}, 'grundlagen', 'ex-1')
    expect(first.result.allowed).toBe(true)
    expect(first.result.reason).toBe('claimed')
    expect(first.nextOpens.grundlagen).toBe('ex-1')

    const again = claimCatalogTaskLocal(
      'free',
      first.nextOpens,
      'grundlagen',
      'ex-1',
    )
    expect(again.result.allowed).toBe(true)
    expect(again.result.reason).toBe('already_claimed')
  })

  it('blocks a second Free task in the same category', () => {
    const opens = { grundlagen: 'ex-1' }
    expect(canOpenCatalogTask('free', opens, 'grundlagen', 'ex-2')).toBe(false)
    const blocked = claimCatalogTaskLocal('free', opens, 'grundlagen', 'ex-2')
    expect(blocked.result.allowed).toBe(false)
    expect(blocked.result.reason).toBe('category_limit')
    expect(blocked.result.openedTaskId).toBe('ex-1')
  })

  it('allows one Free task per distinct category', () => {
    const a = claimCatalogTaskLocal('free', {}, 'grundlagen', 'ex-1')
    const b = claimCatalogTaskLocal(
      'free',
      a.nextOpens,
      'umsatzsteuer',
      'ex-9',
    )
    expect(b.result.allowed).toBe(true)
    expect(b.nextOpens).toEqual({
      grundlagen: 'ex-1',
      umsatzsteuer: 'ex-9',
    })
  })

  it('wires feature matrix: Free limited catalog, Ultra coaching only', () => {
    expect(planHasFeature('free', 'catalog_lernen_ueben')).toBe(true)
    expect(planHasFeature('free', 'ultra_generator')).toBe(false)
    expect(planHasFeature('flow', 'ultra_hints')).toBe(false)
    expect(planHasFeature('ultra', 'ultra_adaptive')).toBe(true)
    expect(planHasFeature('flow', 'test_groups')).toBe(true)
  })
})
