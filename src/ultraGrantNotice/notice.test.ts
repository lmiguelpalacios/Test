import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { EntitlementGrant } from '../entitlements'
import {
  setDemoTestGroupStorage,
  writeDemoEntitlementGrants,
} from '../testGroups/localStore'
import { loadPendingUltraNotice, markPendingUltraNoticeSeen } from './api'
import {
  buildUltraGrantMailHtml,
  buildUltraGrantMailText,
  ultraGrantNoticeText,
} from './copy'
import { formatBerlinDate } from './dates'
import {
  markDemoUltraNoticeSeen,
  readDemoPendingUltraNotice,
  setUltraGrantNoticeStorage,
} from './localStore'
import { pickPendingUltraNotice, resolvePlaeneUltraEndDate } from './resolve'

function grant(
  partial: Partial<EntitlementGrant> & Pick<EntitlementGrant, 'id' | 'source'>,
): EntitlementGrant {
  return {
    id: partial.id,
    planId: 'ultra',
    source: partial.source,
    sourceRef: partial.sourceRef ?? null,
    organizationId: partial.organizationId ?? null,
    startsAt: partial.startsAt ?? '2026-12-01T00:00:00.000Z',
    endsAt: partial.endsAt ?? '2027-03-01T12:00:00.000Z',
    revokedAt: partial.revokedAt ?? null,
    userId: partial.userId ?? 'user-1',
  }
}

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

describe('ultra grant notice', () => {
  const now = new Date('2026-12-24T12:00:00.000Z')

  beforeEach(() => {
    const storage = createMemoryStorage()
    setDemoTestGroupStorage(storage)
    setUltraGrantNoticeStorage(storage)
    writeDemoEntitlementGrants([])
  })

  afterEach(() => {
    writeDemoEntitlementGrants([])
    setDemoTestGroupStorage(null)
    setUltraGrantNoticeStorage(null)
  })

  it('shows one notice for concurrent grants using the latest end date', () => {
    const pending = pickPendingUltraNotice(
      [
        grant({
          id: 'a',
          source: 'test_group',
          endsAt: '2027-01-10T12:00:00.000Z',
        }),
        grant({
          id: 'b',
          source: 'admin_grant',
          endsAt: '2027-03-20T12:00:00.000Z',
        }),
      ],
      new Set(),
      null,
      now,
    )
    expect(pending?.endsAt).toBe('2027-03-20T12:00:00.000Z')
    expect(pending?.keys).toHaveLength(2)
  })

  it('hides expired and revoked grants', () => {
    expect(
      pickPendingUltraNotice(
        [
          grant({
            id: 'expired',
            source: 'admin_grant',
            endsAt: '2026-12-01T00:00:00.000Z',
          }),
          grant({
            id: 'revoked',
            source: 'test_group',
            revokedAt: '2026-12-20T00:00:00.000Z',
          }),
        ],
        new Set(),
        null,
        now,
      ),
    ).toBeNull()
  })

  it('shows the notice only once after dismiss', async () => {
    writeDemoEntitlementGrants([
      grant({ id: 'g1', source: 'admin_grant' }),
    ])
    const first = await loadPendingUltraNotice({ mode: 'local' })
    expect(first).toEqual({
      ok: true,
      show: true,
      endsAt: '2027-03-01T12:00:00.000Z',
      unlocks: [
        { entitlementId: 'g1', grantStartsAt: '2026-12-01T00:00:00.000Z' },
      ],
    })
    expect(
      await markPendingUltraNoticeSeen({
        mode: 'local',
        unlocks: first.ok ? first.unlocks : [],
      }),
    ).toBe(true)
    const second = await loadPendingUltraNotice({ mode: 'local' })
    expect(second).toEqual({
      ok: true,
      show: false,
      endsAt: null,
      unlocks: [],
    })
  })

  it('does not mark a grant that arrived after the notice was loaded', async () => {
    writeDemoEntitlementGrants([
      grant({ id: 'g1', source: 'admin_grant' }),
    ])
    const first = await loadPendingUltraNotice({ mode: 'local' })
    expect(first.ok && first.show).toBe(true)
    writeDemoEntitlementGrants([
      grant({ id: 'g1', source: 'admin_grant' }),
      grant({
        id: 'g2',
        source: 'test_group',
        startsAt: '2026-12-24T00:00:00.000Z',
        endsAt: '2027-04-01T12:00:00.000Z',
      }),
    ])
    expect(
      await markPendingUltraNoticeSeen({
        mode: 'local',
        unlocks: first.ok ? first.unlocks : [],
      }),
    ).toBe(true)
    const next = await loadPendingUltraNotice({ mode: 'local' })
    expect(next).toEqual({
      ok: true,
      show: true,
      endsAt: '2027-04-01T12:00:00.000Z',
      unlocks: [
        { entitlementId: 'g2', grantStartsAt: '2026-12-24T00:00:00.000Z' },
      ],
    })
  })

  it('shows the notice again after a new unlock startsAt', () => {
    writeDemoEntitlementGrants([
      grant({
        id: 'g1',
        source: 'admin_grant',
        startsAt: '2026-12-01T00:00:00.000Z',
      }),
    ])
    markDemoUltraNoticeSeen([
      { entitlementId: 'g1', grantStartsAt: '2026-12-01T00:00:00.000Z' },
    ])
    expect(readDemoPendingUltraNotice()).toBeNull()
    writeDemoEntitlementGrants([
      grant({
        id: 'g1',
        source: 'admin_grant',
        startsAt: '2026-12-24T00:00:00.000Z',
        endsAt: '2027-03-24T00:00:00.000Z',
      }),
    ])
    expect(readDemoPendingUltraNotice()?.endsAt).toBe('2027-03-24T00:00:00.000Z')
  })

  it('does not throw when demo storage is empty or broken', async () => {
    setUltraGrantNoticeStorage({
      getItem() {
        throw new Error('blocked')
      },
      setItem() {
        throw new Error('blocked')
      },
      removeItem() {
        throw new Error('blocked')
      },
    })
    await expect(loadPendingUltraNotice({ mode: 'local' })).resolves.toEqual({
      ok: true,
      show: false,
      endsAt: null,
      unlocks: [],
    })
  })

  it('formats the notice and mail copy in German', () => {
    expect(formatBerlinDate('2027-03-24T23:30:00.000Z')).toBe('25.03.2027')
    expect(ultraGrantNoticeText('2027-03-01T12:00:00.000Z')).toBe(
      'Ultra ist für dich bis 01.03.2027 freigeschaltet',
    )
    const text = buildUltraGrantMailText('2027-03-01T12:00:00.000Z')
    expect(text).toContain('Ultra ist für dich bis 01.03.2027 freigeschaltet.')
    expect(text).toContain('https://fibuflow.cloud')
    expect(text).toContain('keine Zahlung nötig')
    expect(text).toContain('nicht automatisch')
    expect(buildUltraGrantMailHtml('2027-03-01T12:00:00.000Z')).toContain(
      '01.03.2027',
    )
  })
})

describe('/plaene Ultra end date', () => {
  const now = new Date('2026-12-24T12:00:00.000Z')

  it('shows the scoped Ultra end date', () => {
    expect(
      resolvePlaeneUltraEndDate(
        [grant({ id: 'a', source: 'admin_grant' })],
        null,
        now,
      ),
    ).toBe('01.03.2027')
  })

  it('hides the date when Stripe Ultra is also active', () => {
    expect(
      resolvePlaeneUltraEndDate(
        [
          grant({ id: 'a', source: 'test_group' }),
          grant({ id: 's', source: 'stripe', endsAt: '2027-01-01T00:00:00.000Z' }),
        ],
        null,
        now,
      ),
    ).toBeNull()
  })

  it('ignores stripe-only Ultra', () => {
    expect(
      resolvePlaeneUltraEndDate(
        [grant({ id: 's', source: 'stripe' })],
        null,
        now,
      ),
    ).toBeNull()
  })
})

describe('online notice load errors', () => {
  it('returns ok false without throwing when supabase is missing', async () => {
    await expect(loadPendingUltraNotice({ mode: 'supabase' })).resolves.toEqual({
      ok: false,
    })
  })
})
