import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearDemoSchoolContacts,
  listDemoSchoolContacts,
  setDemoSchoolContactAdmin,
  setDemoSchoolContactStorage,
  submitDemoSchoolContact,
} from './localStore'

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

const validInput = {
  schoolName: 'Online Schule',
  schoolType: 'Gymnasium',
  address: 'Testweg 1, 10115 Berlin',
  contactName: 'Max Muster',
  phone: '+49 30 111',
  email: 'max@online.schule',
}

describe('school contact API supabase fail-closed', () => {
  let storage: Storage
  const fetchMock = vi.fn()

  beforeEach(() => {
    storage = createMemoryStorage()
    setDemoSchoolContactStorage(storage)
    clearDemoSchoolContacts()
    setDemoSchoolContactAdmin(true)
    getSupabaseClient.mockReset()
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    setDemoSchoolContactStorage(null)
    vi.unstubAllGlobals()
  })

  it('does not fall back to demo store when supabase client is missing', async () => {
    getSupabaseClient.mockReturnValue(null)
    const {
      listSchoolContacts,
      updateSchoolContactStatus,
      canManageSchoolContacts,
      submitSchoolContact,
    } = await import('./api')

    fetchMock.mockRejectedValue(new Error('network down'))

    expect(
      await submitSchoolContact({
        mode: 'supabase',
        input: validInput,
        userId: 'online-user',
      }),
    ).toEqual({ ok: false, reason: 'rpc_unavailable' })

    expect(await listSchoolContacts({ mode: 'supabase' })).toEqual({
      ok: false,
      reason: 'client_missing',
    })
    expect(
      await updateSchoolContactStatus({
        mode: 'supabase',
        id: 'missing',
        status: 'kontaktiert',
      }),
    ).toEqual({ ok: false, reason: 'client_missing' })
    expect(await canManageSchoolContacts({ mode: 'supabase' })).toBe(false)
    expect(listDemoSchoolContacts()).toEqual([])
  })

  it('does not fall back to demo store on RPC / API errors', async () => {
    getSupabaseClient.mockReturnValue({
      rpc: vi.fn(async () => ({
        data: null,
        error: { message: 'function missing' },
      })),
    })
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ok: false, code: 'rpc_unavailable' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    const {
      listSchoolContacts,
      updateSchoolContactStatus,
      canManageSchoolContacts,
      submitSchoolContact,
    } = await import('./api')

    expect(
      await submitSchoolContact({
        mode: 'supabase',
        input: validInput,
      }),
    ).toEqual({ ok: false, reason: 'rpc_unavailable' })
    expect(await listSchoolContacts({ mode: 'supabase' })).toEqual({
      ok: false,
      reason: 'rpc_unavailable',
    })
    expect(
      await updateSchoolContactStatus({
        mode: 'supabase',
        id: 'x',
        status: 'kontaktiert',
      }),
    ).toEqual({ ok: false, reason: 'rpc_unavailable' })
    expect(await canManageSchoolContacts({ mode: 'supabase' })).toBe(false)

    // Prove demo path still works in local mode, but was not used above.
    submitDemoSchoolContact(validInput, 'local-only')
    expect(listDemoSchoolContacts()).toHaveLength(1)
  })
})
