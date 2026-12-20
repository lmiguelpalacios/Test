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
      auth: {
        getSession: vi.fn(async () => ({ data: { session: null } })),
      },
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

  it('sends Authorization Bearer from session and never userId in the body', async () => {
    getSupabaseClient.mockReturnValue({
      auth: {
        getSession: vi.fn(async () => ({
          data: {
            session: { access_token: 'session-access-token' },
          },
        })),
      },
    })
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          id: '11111111-1111-4111-8111-111111111111',
          status: 'neu',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    const { submitSchoolContact } = await import('./api')
    const result = await submitSchoolContact({
      mode: 'supabase',
      input: validInput,
      userId: 'should-not-appear-in-body',
    })
    expect(result).toEqual({
      ok: true,
      id: '11111111-1111-4111-8111-111111111111',
      status: 'neu',
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const call = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit | undefined,
    ]
    const headers = call[1]?.headers as Record<string, string>
    expect(headers.Authorization).toBe('Bearer session-access-token')
    const body = JSON.parse(String(call[1]?.body)) as Record<string, unknown>
    expect(body.userId).toBeUndefined()
    expect(body.schoolName).toBe('Online Schule')
  })
})
