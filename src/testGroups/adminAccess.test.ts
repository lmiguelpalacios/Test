import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const getSupabaseClient = vi.fn()

vi.mock('../supabase/client', () => ({
  getSupabaseClient: () => getSupabaseClient(),
}))

describe('canManageAdminTestGroups', () => {
  beforeEach(() => {
    getSupabaseClient.mockReset()
  })

  afterEach(() => {
    vi.resetModules()
  })

  it('allows local demo preview without a paid plan', async () => {
    const { canManageAdminTestGroups } = await import('./adminAccess')
    expect(await canManageAdminTestGroups({ mode: 'local' })).toBe(true)
  })

  it('fails closed when the supabase client is missing', async () => {
    getSupabaseClient.mockReturnValue(null)
    const { canManageAdminTestGroups } = await import('./adminAccess')
    expect(await canManageAdminTestGroups({ mode: 'supabase' })).toBe(false)
  })

  it('fails closed when is_platform_admin errors', async () => {
    getSupabaseClient.mockReturnValue({
      rpc: vi.fn(async () => ({ data: null, error: { message: 'rpc down' } })),
    })
    const { canManageAdminTestGroups } = await import('./adminAccess')
    expect(await canManageAdminTestGroups({ mode: 'supabase' })).toBe(false)
  })

  it('denies authenticated non-admins even on Flow/Ultra', async () => {
    getSupabaseClient.mockReturnValue({
      rpc: vi.fn(async () => ({ data: false, error: null })),
    })
    const { canManageAdminTestGroups } = await import('./adminAccess')
    expect(await canManageAdminTestGroups({ mode: 'supabase' })).toBe(false)
  })

  it('allows platform_admin regardless of plan', async () => {
    getSupabaseClient.mockReturnValue({
      rpc: vi.fn(async (fn: string) => {
        expect(fn).toBe('is_platform_admin')
        return { data: true, error: null }
      }),
    })
    const { canManageAdminTestGroups } = await import('./adminAccess')
    expect(await canManageAdminTestGroups({ mode: 'supabase' })).toBe(true)
  })
})
