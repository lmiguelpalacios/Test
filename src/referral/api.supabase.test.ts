import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ensureDemoReferralCode,
  setDemoReferralStorage,
} from './localStore'
import {
  readDemoEntitlementGrants,
  setDemoTestGroupStorage,
  writeDemoEntitlementGrants,
} from '../testGroups/localStore'

const getSupabaseClient = vi.fn()

vi.mock('../supabase/client', () => ({
  getSupabaseClient: () => getSupabaseClient(),
}))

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

describe('referral API supabase fail-closed', () => {
  let storage: Storage

  beforeEach(() => {
    storage = createMemoryStorage()
    setDemoReferralStorage(storage)
    setDemoTestGroupStorage(storage)
    writeDemoEntitlementGrants([])
    getSupabaseClient.mockReset()
  })

  afterEach(() => {
    setDemoReferralStorage(null)
    setDemoTestGroupStorage(null)
  })

  it('does not write a local demo code when supabase client is missing', async () => {
    getSupabaseClient.mockReturnValue(null)
    const { ensureReferralCode, fetchReferralDashboard, attributeReferral } =
      await import('./api')

    const ensured = await ensureReferralCode({
      mode: 'supabase',
      userId: 'online-user',
    })
    expect(ensured).toEqual({ ok: false, reason: 'rpc_unavailable' })

    const dash = await fetchReferralDashboard({
      mode: 'supabase',
      userId: 'online-user',
    })
    expect(dash.ok).toBe(false)
    expect(dash.code).toBeNull()

    const attributed = await attributeReferral({
      mode: 'supabase',
      code: 'FREUND01',
      userId: 'online-user',
    })
    expect(attributed).toEqual({ ok: false, reason: 'rpc_unavailable' })

    expect(storage.getItem('fibuflow.demoReferralCodes')).toBeNull()
    expect(storage.getItem('fibuflow.demoReferralAttributions')).toBeNull()
    expect(readDemoEntitlementGrants()).toEqual([])
  })

  it('does not fall back to local demo storage on supabase RPC errors', async () => {
    getSupabaseClient.mockReturnValue({
      rpc: vi.fn(async () => ({
        data: null,
        error: { message: 'function missing' },
      })),
      from: vi.fn(() => ({
        select: () => ({
          or: () => ({
            order: () => ({
              limit: async () => ({
                data: null,
                error: { message: 'relation missing' },
              }),
            }),
          }),
        }),
      })),
    })
    const {
      ensureReferralCode,
      fetchReferralDashboard,
      fetchReferralAudit,
      attributeReferral,
    } = await import('./api')

    expect(
      await ensureReferralCode({ mode: 'supabase', userId: 'online-user' }),
    ).toEqual({ ok: false, reason: 'rpc_unavailable' })
    expect(
      (await fetchReferralDashboard({ mode: 'supabase', userId: 'online-user' }))
        .ok,
    ).toBe(false)
    expect(
      await fetchReferralAudit({ mode: 'supabase', userId: 'online-user' }),
    ).toEqual({ ok: false, reason: 'rpc_unavailable' })
    expect(
      await attributeReferral({
        mode: 'supabase',
        code: 'FREUND01',
        userId: 'online-user',
      }),
    ).toEqual({ ok: false, reason: 'rpc_unavailable' })

    // Local demo helpers still work when explicitly requested.
    expect(ensureDemoReferralCode('local-user')).toMatch(/^[A-Z0-9]{8}$/)
    expect(storage.getItem('fibuflow.demoReferralAttributions')).toBeNull()
  })
})
