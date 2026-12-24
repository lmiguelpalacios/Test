import { getSupabaseClient } from '../supabase/client'
import {
  activateDemoTestGroup,
  assignDemoMember,
  assignDemoMemberByEmail,
  createDemoTestGroup,
  grantDemoAdminUltra,
  grantDemoAdminUltraByEmail,
  listDemoAdminUltraGrants,
  readDemoEntitlementGrants,
  readDemoOrgRoster,
  readDemoTestGroupMembers,
  readDemoTestGroups,
  revokeDemoAdminUltra,
  searchDemoPlatformUsers,
  setDemoMemberUltra,
  unassignDemoMember,
} from './localStore'
import type {
  ActivateResult,
  AdminUltraGrant,
  AdminUltraStatus,
  PlatformUser,
  TestGroup,
  TestGroupApiResult,
  TestGroupMember,
} from './types'

function fail(message: string): { ok: false; message: string } {
  return { ok: false, message }
}

function mapGroupRow(row: Record<string, unknown>): TestGroup | null {
  if (typeof row.id !== 'string') return null
  if (typeof row.name !== 'string') return null
  if (typeof row.created_by !== 'string') return null
  if (typeof row.created_at !== 'string') return null
  if (typeof row.updated_at !== 'string') return null
  return {
    id: row.id,
    organizationId:
      typeof row.organization_id === 'string' ? row.organization_id : null,
    name: row.name,
    notes: typeof row.notes === 'string' ? row.notes : null,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    activatedAt: typeof row.activated_at === 'string' ? row.activated_at : null,
    ultraEndsAt:
      typeof row.ultra_ends_at === 'string' ? row.ultra_ends_at : null,
  }
}

function mapMemberRow(row: Record<string, unknown>): TestGroupMember | null {
  if (typeof row.user_id !== 'string') return null
  return {
    testGroupId:
      typeof row.test_group_id === 'string' ? row.test_group_id : '',
    userId: row.user_id,
    assignedBy: typeof row.assigned_by === 'string' ? row.assigned_by : '',
    assignedAt: typeof row.assigned_at === 'string' ? row.assigned_at : '',
    grantUltra: row.grant_ultra === true,
    ultraActive: row.ultra_active === true,
    email: typeof row.email === 'string' ? row.email : null,
    displayName:
      typeof row.email === 'string' ? row.email.split('@')[0] ?? null : null,
  }
}

function mapUserRow(row: Record<string, unknown>): PlatformUser | null {
  if (typeof row.user_id !== 'string') return null
  if (typeof row.email !== 'string') return null
  return {
    userId: row.user_id,
    email: row.email,
    createdAt: typeof row.created_at === 'string' ? row.created_at : '',
  }
}

function mapRpcError(message: string | undefined, fallback: string): string {
  const raw = message || ''
  if (/forbidden/i.test(raw) || /platform_admin required/i.test(raw)) {
    return 'Nur für Plattform-Admins.'
  }
  if (/user_not_found/i.test(raw)) {
    return 'Kein registrierter Nutzer mit dieser E-Mail.'
  }
  if (/invalid_args/i.test(raw)) {
    return 'Eingabe ungültig.'
  }
  if (/already_activated/i.test(raw)) {
    return 'Gruppe ist bereits aktiviert.'
  }
  if (/no_ultra_members/i.test(raw)) {
    return 'Mindestens ein Mitglied muss für Ultra markiert sein.'
  }
  if (/no_members/i.test(raw)) {
    return 'Zuerst Mitglieder zuweisen.'
  }
  if (/not_found/i.test(raw)) {
    return 'Testgruppe nicht gefunden.'
  }
  return raw || fallback
}

export async function listTestGroups(options: {
  mode: 'local' | 'supabase'
}): Promise<TestGroupApiResult<TestGroup[]>> {
  if (options.mode === 'local') {
    return { ok: true, data: readDemoTestGroups() }
  }

  const client = getSupabaseClient()
  if (!client) return fail('Supabase nicht verfügbar.')

  const { data, error } = await client
    .from('test_groups')
    .select('*')
    .order('created_at', { ascending: false })

  if (error || !Array.isArray(data)) {
    return fail(error?.message || 'Testgruppen konnten nicht geladen werden.')
  }
  const out: TestGroup[] = []
  for (const row of data) {
    const mapped = mapGroupRow(row as Record<string, unknown>)
    if (mapped) out.push(mapped)
  }
  return { ok: true, data: out }
}

export async function listTestGroupMembers(options: {
  mode: 'local' | 'supabase'
  testGroupId: string
}): Promise<TestGroupApiResult<TestGroupMember[]>> {
  if (options.mode === 'local') {
    const roster = readDemoOrgRoster()
    return {
      ok: true,
      data: readDemoTestGroupMembers()
        .filter((item) => item.testGroupId === options.testGroupId)
        .map((item) => {
          const person = roster.find((r) => r.userId === item.userId)
          return {
            ...item,
            grantUltra: item.grantUltra !== false,
            ultraActive: readDemoEntitlementGrants().some(
              (grant) =>
                grant.source === 'test_group' &&
                grant.sourceRef === options.testGroupId &&
                grant.planId === 'ultra' &&
                grant.userId === item.userId &&
                !grant.revokedAt &&
                (!grant.endsAt || Date.parse(grant.endsAt) > Date.now()),
            ),
            displayName: person?.displayName ?? item.displayName ?? null,
            email: person?.email ?? item.email ?? null,
            role: person?.role ?? item.role ?? null,
          }
        }),
    }
  }

  const client = getSupabaseClient()
  if (!client) return fail('Supabase nicht verfügbar.')

  const { data, error } = await client.rpc('list_admin_test_group_members', {
    p_test_group_id: options.testGroupId,
  })

  if (error || !Array.isArray(data)) {
    return fail(mapRpcError(error?.message, 'Mitglieder konnten nicht geladen werden.'))
  }
  const out: TestGroupMember[] = []
  for (const row of data as Record<string, unknown>[]) {
    const mapped = mapMemberRow({
      ...row,
      test_group_id: options.testGroupId,
    })
    if (mapped) out.push(mapped)
  }
  return { ok: true, data: out }
}

export async function searchPlatformUsers(options: {
  mode: 'local' | 'supabase'
  query: string
}): Promise<TestGroupApiResult<PlatformUser[]>> {
  if (options.mode === 'local') {
    return { ok: true, data: searchDemoPlatformUsers(options.query) }
  }

  const client = getSupabaseClient()
  if (!client) return fail('Supabase nicht verfügbar.')

  const { data, error } = await client.rpc('search_platform_users', {
    p_query: options.query,
    p_limit: 50,
  })
  if (error || !Array.isArray(data)) {
    return fail(mapRpcError(error?.message, 'Nutzersuche fehlgeschlagen.'))
  }
  const out: PlatformUser[] = []
  for (const row of data as Record<string, unknown>[]) {
    const mapped = mapUserRow(row)
    if (mapped) out.push(mapped)
  }
  return { ok: true, data: out }
}

export async function createTestGroup(options: {
  mode: 'local' | 'supabase'
  name: string
  notes?: string | null
  createdBy: string
}): Promise<{ ok: true; group: TestGroup } | { ok: false; message: string }> {
  const name = options.name.trim()
  if (!name) return { ok: false, message: 'Name fehlt.' }

  if (options.mode === 'local') {
    const group = createDemoTestGroup({
      organizationId: null,
      name,
      notes: options.notes,
      createdBy: options.createdBy,
    })
    return { ok: true, group }
  }

  const client = getSupabaseClient()
  if (!client) return { ok: false, message: 'Supabase nicht verfügbar.' }

  const { data, error } = await client.rpc('create_test_group', {
    p_name: name,
    p_notes: options.notes ?? null,
  })

  if (error) {
    return { ok: false, message: mapRpcError(error.message, 'Anlegen fehlgeschlagen.') }
  }

  const groups = await listTestGroups({ mode: 'supabase' })
  if (!groups.ok) return groups
  const group = groups.data.find((item) => item.id === data)
  if (!group) {
    return {
      ok: false,
      message: 'Gruppe angelegt, aber Lesen fehlgeschlagen (Migration?).',
    }
  }
  return { ok: true, group }
}

export async function assignMemberByEmail(options: {
  mode: 'local' | 'supabase'
  testGroupId: string
  email: string
  assignedBy: string
  grantUltra: boolean
}): Promise<
  | { ok: true; userId: string; ultraGranted: boolean }
  | { ok: true; userId: null; ultraGranted: boolean; mailUserMissing: true }
  | { ok: false; message: string }
> {
  const email = options.email.trim()
  if (!email) return { ok: false, message: 'E-Mail fehlt.' }
  if (typeof options.grantUltra !== 'boolean') {
    return { ok: false, message: 'Ultra-Auswahl fehlt.' }
  }

  if (options.mode === 'local') {
    try {
      const member = assignDemoMemberByEmail({
        testGroupId: options.testGroupId,
        email,
        assignedBy: options.assignedBy,
        grantUltra: options.grantUltra,
      })
      return {
        ok: true,
        userId: member.userId,
        ultraGranted: member.grantUltra === true,
      }
    } catch (error) {
      const code = error instanceof Error ? error.message : 'error'
      if (code === 'user_not_found') {
        return { ok: false, message: 'Kein registrierter Nutzer mit dieser E-Mail.' }
      }
      return { ok: false, message: 'Zuweisen fehlgeschlagen.' }
    }
  }

  const client = getSupabaseClient()
  if (!client) return { ok: false, message: 'Supabase nicht verfügbar.' }

  const { data, error } = await client.rpc('assign_test_group_member_by_email', {
    p_test_group_id: options.testGroupId,
    p_email: email,
    p_grant_ultra: options.grantUltra,
  })
  if (error) {
    return { ok: false, message: mapRpcError(error.message, 'Zuweisen fehlgeschlagen.') }
  }
  const payload = data as Record<string, unknown> | null
  if (typeof payload?.user_id !== 'string' || !payload.user_id) {
    return {
      ok: true,
      userId: null,
      ultraGranted: payload?.ultra_granted === true,
      mailUserMissing: true,
    }
  }
  return {
    ok: true,
    userId: payload.user_id,
    ultraGranted: payload?.ultra_granted === true,
  }
}

export async function assignMember(options: {
  mode: 'local' | 'supabase'
  testGroupId: string
  userId: string
  assignedBy: string
  grantUltra: boolean
}): Promise<
  | { ok: true; userId: string; ultraGranted: boolean }
  | { ok: false; message: string }
> {
  if (typeof options.grantUltra !== 'boolean') {
    return { ok: false, message: 'Ultra-Auswahl fehlt.' }
  }

  if (options.mode === 'local') {
    const member = assignDemoMember({
      testGroupId: options.testGroupId,
      userId: options.userId,
      assignedBy: options.assignedBy,
      grantUltra: options.grantUltra,
    })
    return {
      ok: true,
      userId: member.userId,
      ultraGranted: member.grantUltra === true,
    }
  }

  const client = getSupabaseClient()
  if (!client) return { ok: false, message: 'Supabase nicht verfügbar.' }

  const { data, error } = await client.rpc('assign_test_group_member', {
    p_test_group_id: options.testGroupId,
    p_user_id: options.userId,
    p_grant_ultra: options.grantUltra,
  })
  if (error) {
    return { ok: false, message: mapRpcError(error.message, 'Zuweisen fehlgeschlagen.') }
  }
  const payload = data as Record<string, unknown> | null
  return {
    ok: true,
    userId: options.userId,
    ultraGranted: payload?.ultra_granted === true,
  }
}

export async function unassignMember(options: {
  mode: 'local' | 'supabase'
  testGroupId: string
  userId: string
}): Promise<{ ok: true } | { ok: false; message: string }> {
  if (options.mode === 'local') {
    unassignDemoMember(options.testGroupId, options.userId)
    return { ok: true }
  }

  const client = getSupabaseClient()
  if (!client) return { ok: false, message: 'Supabase nicht verfügbar.' }

  const { error } = await client.rpc('unassign_test_group_member', {
    p_test_group_id: options.testGroupId,
    p_user_id: options.userId,
  })
  if (error) {
    return { ok: false, message: mapRpcError(error.message, 'Entfernen fehlgeschlagen.') }
  }
  return { ok: true }
}

export async function activateTestGroup(options: {
  mode: 'local' | 'supabase'
  testGroupId: string
}): Promise<{ ok: true; result: ActivateResult } | { ok: false; message: string }> {
  if (options.mode === 'local') {
    try {
      const result = activateDemoTestGroup(options.testGroupId)
      return { ok: true, result }
    } catch (error) {
      const code = error instanceof Error ? error.message : 'error'
      if (code === 'already_activated') {
        return { ok: false, message: 'Gruppe ist bereits aktiviert.' }
      }
      if (code === 'no_members') {
        return { ok: false, message: 'Zuerst Mitglieder zuweisen.' }
      }
      if (code === 'no_ultra_members') {
        return {
          ok: false,
          message: 'Mindestens ein Mitglied muss für Ultra markiert sein.',
        }
      }
      return { ok: false, message: 'Aktivierung fehlgeschlagen.' }
    }
  }

  const client = getSupabaseClient()
  if (!client) return { ok: false, message: 'Supabase nicht verfügbar.' }

  const { data, error } = await client.rpc('activate_test_group', {
    p_test_group_id: options.testGroupId,
  })

  if (error) {
    return { ok: false, message: mapRpcError(error.message, 'Aktivierung fehlgeschlagen.') }
  }

  const payload = data as Record<string, unknown> | null
  if (!payload || payload.ok !== true) {
    return { ok: false, message: 'Unerwartete Antwort.' }
  }

  return {
    ok: true,
    result: {
      ok: true,
      testGroupId: String(payload.test_group_id),
      activatedAt: String(payload.activated_at),
      ultraEndsAt: String(payload.ultra_ends_at),
      membersGranted: Number(payload.members_granted ?? 0),
    },
  }
}

export async function setMemberUltra(options: {
  mode: 'local' | 'supabase'
  testGroupId: string
  userId: string
  grantUltra: boolean
}): Promise<
  | { ok: true; ultraGranted: boolean }
  | { ok: false; message: string }
> {
  if (typeof options.grantUltra !== 'boolean') {
    return { ok: false, message: 'Ultra-Auswahl fehlt.' }
  }

  if (options.mode === 'local') {
    try {
      setDemoMemberUltra({
        testGroupId: options.testGroupId,
        userId: options.userId,
        grantUltra: options.grantUltra,
      })
      return { ok: true, ultraGranted: options.grantUltra === true }
    } catch {
      return { ok: false, message: 'Ultra-Status konnte nicht geändert werden.' }
    }
  }

  const client = getSupabaseClient()
  if (!client) return { ok: false, message: 'Supabase nicht verfügbar.' }

  const { data, error } = await client.rpc('set_test_group_member_ultra', {
    p_test_group_id: options.testGroupId,
    p_user_id: options.userId,
    p_grant_ultra: options.grantUltra,
  })
  if (error) {
    return {
      ok: false,
      message: mapRpcError(error.message, 'Ultra-Status konnte nicht geändert werden.'),
    }
  }
  const payload = data as Record<string, unknown> | null
  return { ok: true, ultraGranted: payload?.ultra_granted === true }
}

function parseAdminUltraStatus(value: unknown): AdminUltraStatus | null {
  if (value === 'active' || value === 'expired' || value === 'revoked') return value
  return null
}

function mapAdminUltraRow(row: Record<string, unknown>): AdminUltraGrant | null {
  if (typeof row.user_id !== 'string') return null
  if (typeof row.email !== 'string') return null
  if (typeof row.starts_at !== 'string') return null
  const status = parseAdminUltraStatus(row.status)
  if (!status) return null
  return {
    userId: row.user_id,
    email: row.email,
    startsAt: row.starts_at,
    endsAt: typeof row.ends_at === 'string' ? row.ends_at : null,
    revokedAt: typeof row.revoked_at === 'string' ? row.revoked_at : null,
    status,
    grantedBy: typeof row.granted_by === 'string' ? row.granted_by : null,
  }
}

export async function listAdminUltraGrants(options: {
  mode: 'local' | 'supabase'
}): Promise<TestGroupApiResult<AdminUltraGrant[]>> {
  if (options.mode === 'local') {
    return { ok: true, data: listDemoAdminUltraGrants() }
  }

  const client = getSupabaseClient()
  if (!client) return fail('Supabase nicht verfügbar.')

  const { data, error } = await client.rpc('list_admin_ultra_grants')
  if (error || !Array.isArray(data)) {
    return fail(
      mapRpcError(error?.message, 'Individuelle Ultra-Freischaltungen konnten nicht geladen werden.'),
    )
  }
  const out: AdminUltraGrant[] = []
  for (const row of data as Record<string, unknown>[]) {
    const mapped = mapAdminUltraRow(row)
    if (mapped) out.push(mapped)
  }
  return { ok: true, data: out }
}

export async function grantAdminUltra(options: {
  mode: 'local' | 'supabase'
  userId: string
  grantedBy: string
}): Promise<
  | { ok: true; alreadyActive: boolean; userId: string }
  | { ok: false; message: string }
> {
  if (options.mode === 'local') {
    try {
      const result = grantDemoAdminUltra({
        userId: options.userId,
        grantedBy: options.grantedBy,
      })
      return {
        ok: true,
        alreadyActive: result.alreadyActive,
        userId: options.userId,
      }
    } catch {
      return { ok: false, message: 'Ultra konnte nicht freigeschaltet werden.' }
    }
  }

  const client = getSupabaseClient()
  if (!client) return { ok: false, message: 'Supabase nicht verfügbar.' }

  const { data, error } = await client.rpc('grant_admin_ultra', {
    p_user_id: options.userId,
  })
  if (error) {
    return {
      ok: false,
      message: mapRpcError(error.message, 'Ultra konnte nicht freigeschaltet werden.'),
    }
  }
  const payload = data as Record<string, unknown> | null
  return {
    ok: true,
    alreadyActive: payload?.already_active === true,
    userId:
      typeof payload?.user_id === 'string' ? payload.user_id : options.userId,
  }
}

export async function grantAdminUltraByEmail(options: {
  mode: 'local' | 'supabase'
  email: string
  grantedBy: string
}): Promise<
  | { ok: true; alreadyActive: boolean; userId: string }
  | { ok: true; alreadyActive: boolean; userId: null; mailUserMissing: true }
  | { ok: false; message: string }
> {
  const email = options.email.trim()
  if (!email) return { ok: false, message: 'E-Mail fehlt.' }

  if (options.mode === 'local') {
    try {
      const result = grantDemoAdminUltraByEmail({
        email,
        grantedBy: options.grantedBy,
      })
      if (!result.grant.userId) {
        return {
          ok: true,
          alreadyActive: result.alreadyActive,
          userId: null,
          mailUserMissing: true,
        }
      }
      return {
        ok: true,
        alreadyActive: result.alreadyActive,
        userId: result.grant.userId,
      }
    } catch (error) {
      const code = error instanceof Error ? error.message : 'error'
      if (code === 'user_not_found') {
        return { ok: false, message: 'Kein registrierter Nutzer mit dieser E-Mail.' }
      }
      return { ok: false, message: 'Ultra konnte nicht freigeschaltet werden.' }
    }
  }

  const client = getSupabaseClient()
  if (!client) return { ok: false, message: 'Supabase nicht verfügbar.' }

  const { data, error } = await client.rpc('grant_admin_ultra_by_email', {
    p_email: email,
  })
  if (error) {
    return {
      ok: false,
      message: mapRpcError(error.message, 'Ultra konnte nicht freigeschaltet werden.'),
    }
  }
  const payload = data as Record<string, unknown> | null
  if (typeof payload?.user_id !== 'string' || !payload.user_id) {
    return {
      ok: true,
      alreadyActive: payload?.already_active === true,
      userId: null,
      mailUserMissing: true,
    }
  }
  return {
    ok: true,
    alreadyActive: payload?.already_active === true,
    userId: payload.user_id,
  }
}

export async function revokeAdminUltra(options: {
  mode: 'local' | 'supabase'
  userId: string
}): Promise<{ ok: true } | { ok: false; message: string }> {
  if (options.mode === 'local') {
    revokeDemoAdminUltra(options.userId)
    return { ok: true }
  }

  const client = getSupabaseClient()
  if (!client) return { ok: false, message: 'Supabase nicht verfügbar.' }

  const { error } = await client.rpc('revoke_admin_ultra', {
    p_user_id: options.userId,
  })
  if (error) {
    return {
      ok: false,
      message: mapRpcError(error.message, 'Widerruf fehlgeschlagen.'),
    }
  }
  return { ok: true }
}
