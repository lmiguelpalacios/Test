import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createDemoTestGroup,
  readDemoTestGroups,
  setDemoTestGroupStorage,
  writeDemoTestGroupMembers,
  writeDemoTestGroups,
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

describe('test groups API supabase fail-closed', () => {
  beforeEach(() => {
    setDemoTestGroupStorage(createMemoryStorage())
    writeDemoTestGroups([])
    writeDemoTestGroupMembers([])
    getSupabaseClient.mockReset()
  })

  afterEach(() => {
    writeDemoTestGroups([])
    writeDemoTestGroupMembers([])
    setDemoTestGroupStorage(null)
  })

  it('does not fall back to demo groups when the client is missing', async () => {
    createDemoTestGroup({
      organizationId: null,
      name: 'Demo Kohorte',
      createdBy: 'demo-admin',
    })
    getSupabaseClient.mockReturnValue(null)
    const { listTestGroups, searchPlatformUsers, createTestGroup } = await import(
      './api'
    )

    expect(await listTestGroups({ mode: 'supabase' })).toEqual({
      ok: false,
      message: 'Supabase nicht verfügbar.',
    })
    expect(await searchPlatformUsers({ mode: 'supabase', query: '' })).toEqual({
      ok: false,
      message: 'Supabase nicht verfügbar.',
    })
    expect(
      await createTestGroup({
        mode: 'supabase',
        name: 'Online',
        createdBy: 'admin',
      }),
    ).toEqual({ ok: false, message: 'Supabase nicht verfügbar.' })
    expect(readDemoTestGroups()).toHaveLength(1)
  })

  it('does not fall back to demo data when RPCs fail', async () => {
    createDemoTestGroup({
      organizationId: null,
      name: 'Demo Kohorte',
      createdBy: 'demo-admin',
    })
    getSupabaseClient.mockReturnValue({
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(async () => ({
            data: null,
            error: { message: 'permission denied' },
          })),
        })),
      })),
      rpc: vi.fn(async () => ({
        data: null,
        error: { message: 'forbidden: platform_admin required' },
      })),
    })

    const {
      listTestGroups,
      searchPlatformUsers,
      assignMemberByEmail,
      activateTestGroup,
    } = await import('./api')

    const listed = await listTestGroups({ mode: 'supabase' })
    expect(listed.ok).toBe(false)
    const searched = await searchPlatformUsers({
      mode: 'supabase',
      query: 'a',
    })
    expect(searched).toEqual({
      ok: false,
      message: 'Nur für Plattform-Admins.',
    })
    expect(
      await assignMemberByEmail({
        mode: 'supabase',
        testGroupId: 'g1',
        email: 'a@example.test',
        assignedBy: 'admin',
        grantUltra: true,
      }),
    ).toEqual({ ok: false, message: 'Nur für Plattform-Admins.' })
    expect(
      await activateTestGroup({ mode: 'supabase', testGroupId: 'g1' }),
    ).toEqual({ ok: false, message: 'Nur für Plattform-Admins.' })
    expect(readDemoTestGroups()).toHaveLength(1)
  })

  it('creates a global group without sending an organization id', async () => {
    const rpc = vi.fn(async (fn: string, args: Record<string, unknown>) => {
      if (fn === 'create_test_group') {
        expect(args).toEqual({ p_name: 'Pilot', p_notes: null })
        expect(args).not.toHaveProperty('p_organization_id')
        return { data: 'group-1', error: null }
      }
      return { data: null, error: { message: 'unexpected' } }
    })
    getSupabaseClient.mockReturnValue({
      rpc,
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          order: vi.fn(async () => ({
            data: [
              {
                id: 'group-1',
                organization_id: null,
                name: 'Pilot',
                notes: null,
                created_by: 'admin',
                created_at: '2026-12-21T00:00:00.000Z',
                updated_at: '2026-12-21T00:00:00.000Z',
                activated_at: null,
                ultra_ends_at: null,
              },
            ],
            error: null,
          })),
        })),
      })),
    })

    const { createTestGroup } = await import('./api')
    const result = await createTestGroup({
      mode: 'supabase',
      name: 'Pilot',
      createdBy: 'admin',
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.group.organizationId).toBeNull()
    }
  })

  it('keeps a successful email unlock when the user id is missing', async () => {
    getSupabaseClient.mockReturnValue({
      rpc: vi.fn(async (fn: string) => {
        if (fn === 'grant_admin_ultra_by_email' || fn === 'assign_test_group_member_by_email') {
          return { data: { ok: true, already_active: false, ultra_granted: true }, error: null }
        }
        return { data: null, error: { message: 'unexpected' } }
      }),
    })
    const { assignMemberByEmail, grantAdminUltraByEmail } = await import('./api')
    await expect(
      grantAdminUltraByEmail({
        mode: 'supabase',
        email: 'learner@example.test',
        grantedBy: 'admin',
      }),
    ).resolves.toEqual({
      ok: true,
      alreadyActive: false,
      userId: null,
      mailUserMissing: true,
    })
    await expect(
      assignMemberByEmail({
        mode: 'supabase',
        testGroupId: 'g1',
        email: 'learner@example.test',
        assignedBy: 'admin',
        grantUltra: true,
      }),
    ).resolves.toEqual({
      ok: true,
      userId: null,
      ultraGranted: true,
      mailUserMissing: true,
    })
  })

  it('maps unknown email assignment to a clean German error', async () => {
    getSupabaseClient.mockReturnValue({
      rpc: vi.fn(async () => ({
        data: null,
        error: { message: 'user_not_found' },
      })),
    })
    const { assignMemberByEmail } = await import('./api')
    expect(
      await assignMemberByEmail({
        mode: 'supabase',
        testGroupId: 'g1',
        email: '  Missing@Example.Test ',
        assignedBy: 'admin',
        grantUltra: false,
      }),
    ).toEqual({
      ok: false,
      message: 'Kein registrierter Nutzer mit dieser E-Mail.',
    })
  })
})
