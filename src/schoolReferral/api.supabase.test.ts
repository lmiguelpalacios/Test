import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearDemoSchoolReferralPrizes,
  listDemoSchoolReferralPrizes,
  setDemoSchoolReferralStorage,
} from './localStore'
import {
  clearDemoSchoolContacts,
  setDemoSchoolContactStorage,
} from '../schoolContact/localStore'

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

describe('school referral API supabase fail-closed', () => {
  beforeEach(() => {
    const storage = createMemoryStorage()
    setDemoSchoolContactStorage(storage)
    setDemoSchoolReferralStorage(storage)
    clearDemoSchoolContacts()
    clearDemoSchoolReferralPrizes()
    getSupabaseClient.mockReset()
  })

  afterEach(() => {
    setDemoSchoolContactStorage(null)
    setDemoSchoolReferralStorage(null)
  })

  it('does not fall back to demo store when supabase client is missing', async () => {
    getSupabaseClient.mockReturnValue(null)
    const {
      listSchoolReferralPrizes,
      markSchoolReferralPayment,
      approveSchoolReferralPrize,
      rejectSchoolReferralPrize,
      markSchoolReferralPaidOutside,
    } = await import('./api')

    expect(await listSchoolReferralPrizes({ mode: 'supabase' })).toEqual({
      ok: false,
      reason: 'client_missing',
    })
    expect(
      await markSchoolReferralPayment({
        mode: 'supabase',
        id: 'x',
        confirmed: true,
      }),
    ).toEqual({ ok: false, reason: 'client_missing' })
    expect(
      await approveSchoolReferralPrize({ mode: 'supabase', id: 'x' }),
    ).toEqual({ ok: false, reason: 'client_missing' })
    expect(
      await rejectSchoolReferralPrize({ mode: 'supabase', id: 'x' }),
    ).toEqual({ ok: false, reason: 'client_missing' })
    expect(
      await markSchoolReferralPaidOutside({ mode: 'supabase', id: 'x' }),
    ).toEqual({ ok: false, reason: 'client_missing' })
    expect(listDemoSchoolReferralPrizes()).toEqual([])
  })

  it('does not fall back to demo store on RPC errors', async () => {
    getSupabaseClient.mockReturnValue({
      rpc: vi.fn(async () => ({
        data: null,
        error: { message: 'function missing' },
      })),
    })
    const {
      listSchoolReferralPrizes,
      approveSchoolReferralPrize,
      markSchoolReferralPayment,
    } = await import('./api')

    expect(await listSchoolReferralPrizes({ mode: 'supabase' })).toEqual({
      ok: false,
      reason: 'rpc_unavailable',
    })
    expect(
      await approveSchoolReferralPrize({ mode: 'supabase', id: 'x' }),
    ).toEqual({ ok: false, reason: 'rpc_unavailable' })
    expect(
      await markSchoolReferralPayment({
        mode: 'supabase',
        id: 'x',
        confirmed: true,
      }),
    ).toEqual({ ok: false, reason: 'rpc_unavailable' })
    expect(listDemoSchoolReferralPrizes()).toEqual([])
  })

  it('surfaces forbidden from RPC without touching demo store', async () => {
    getSupabaseClient.mockReturnValue({
      rpc: vi.fn(async () => ({
        data: { ok: false, reason: 'forbidden' },
        error: null,
      })),
    })
    const { listSchoolReferralPrizes } = await import('./api')
    expect(await listSchoolReferralPrizes({ mode: 'supabase' })).toEqual({
      ok: false,
      reason: 'forbidden',
    })
    expect(listDemoSchoolReferralPrizes()).toEqual([])
  })
})
