import { getSupabaseClient } from '../supabase/client'
import {
  activateDemoTestGroup,
  assignDemoMember,
  createDemoTestGroup,
  readDemoOrgRoster,
  readDemoTestGroupMembers,
  readDemoTestGroups,
  unassignDemoMember,
} from './localStore'
import type {
  ActivateResult,
  OrgRosterEntry,
  TestGroup,
  TestGroupMember,
} from './types'

function mapGroupRow(row: Record<string, unknown>): TestGroup | null {
  if (typeof row.id !== 'string') return null
  if (typeof row.organization_id !== 'string') return null
  if (typeof row.name !== 'string') return null
  if (typeof row.created_by !== 'string') return null
  if (typeof row.created_at !== 'string') return null
  if (typeof row.updated_at !== 'string') return null
  return {
    id: row.id,
    organizationId: row.organization_id,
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
  if (typeof row.test_group_id !== 'string') return null
  if (typeof row.user_id !== 'string') return null
  if (typeof row.assigned_by !== 'string') return null
  if (typeof row.assigned_at !== 'string') return null
  return {
    testGroupId: row.test_group_id,
    userId: row.user_id,
    assignedBy: row.assigned_by,
    assignedAt: row.assigned_at,
  }
}

export async function listTestGroups(options: {
  mode: 'local' | 'supabase'
  organizationId: string | null
}): Promise<TestGroup[]> {
  if (options.mode === 'local') {
    return readDemoTestGroups().filter(
      (item) =>
        !options.organizationId ||
        item.organizationId === options.organizationId ||
        item.organizationId === 'demo-org',
    )
  }

  if (!options.organizationId) return []

  const client = getSupabaseClient()
  if (!client) return []

  const { data, error } = await client
    .from('test_groups')
    .select('*')
    .eq('organization_id', options.organizationId)
    .order('created_at', { ascending: false })

  if (error || !Array.isArray(data)) return []
  const out: TestGroup[] = []
  for (const row of data) {
    const mapped = mapGroupRow(row as Record<string, unknown>)
    if (mapped) out.push(mapped)
  }
  return out
}

export async function listTestGroupMembers(options: {
  mode: 'local' | 'supabase'
  testGroupId: string
}): Promise<TestGroupMember[]> {
  if (options.mode === 'local') {
    const roster = readDemoOrgRoster()
    return readDemoTestGroupMembers()
      .filter((item) => item.testGroupId === options.testGroupId)
      .map((item) => {
        const person = roster.find((r) => r.userId === item.userId)
        return {
          ...item,
          displayName: person?.displayName ?? item.displayName ?? null,
          email: person?.email ?? item.email ?? null,
          role: person?.role ?? item.role ?? null,
        }
      })
  }

  const client = getSupabaseClient()
  if (!client) return []

  const { data, error } = await client
    .from('test_group_members')
    .select('*')
    .eq('test_group_id', options.testGroupId)

  if (error || !Array.isArray(data)) return []
  const out: TestGroupMember[] = []
  for (const row of data) {
    const mapped = mapMemberRow(row as Record<string, unknown>)
    if (mapped) out.push(mapped)
  }
  return out
}

export async function listOrgRoster(options: {
  mode: 'local' | 'supabase'
  organizationId: string | null
}): Promise<OrgRosterEntry[]> {
  if (options.mode === 'local') {
    return readDemoOrgRoster()
  }

  if (!options.organizationId) return []

  const client = getSupabaseClient()
  if (!client) return []

  const { data, error } = await client.rpc('list_test_group_org_roster', {
    p_organization_id: options.organizationId,
  })

  if (error || !Array.isArray(data)) return []
  const out: OrgRosterEntry[] = []
  for (const row of data as Record<string, unknown>[]) {
    if (typeof row.user_id !== 'string') continue
    out.push({
      userId: row.user_id,
      role: typeof row.role === 'string' ? row.role : 'student',
      displayName:
        typeof row.display_name === 'string' ? row.display_name : 'Mitglied',
      email: typeof row.email === 'string' ? row.email : '',
    })
  }
  return out
}

export async function createTestGroup(options: {
  mode: 'local' | 'supabase'
  organizationId: string | null
  name: string
  notes?: string | null
  createdBy: string
}): Promise<{ ok: true; group: TestGroup } | { ok: false; message: string }> {
  const name = options.name.trim()
  if (!name) return { ok: false, message: 'Name fehlt.' }

  if (options.mode === 'local') {
    const group = createDemoTestGroup({
      organizationId: options.organizationId ?? 'demo-org',
      name,
      notes: options.notes,
      createdBy: options.createdBy,
    })
    return { ok: true, group }
  }

  if (!options.organizationId) {
    return { ok: false, message: 'Keine aktive Klasse.' }
  }

  const client = getSupabaseClient()
  if (!client) return { ok: false, message: 'Supabase nicht verfügbar.' }

  const { data, error } = await client.rpc('create_test_group', {
    p_organization_id: options.organizationId,
    p_name: name,
    p_notes: options.notes ?? null,
  })

  if (error) {
    return { ok: false, message: error.message || 'Anlegen fehlgeschlagen.' }
  }

  const groups = await listTestGroups({
    mode: 'supabase',
    organizationId: options.organizationId,
  })
  const group = groups.find((item) => item.id === data)
  if (!group) {
    return {
      ok: false,
      message: 'Gruppe angelegt, aber Lesen fehlgeschlagen (Migration?).',
    }
  }
  return { ok: true, group }
}

export async function assignMember(options: {
  mode: 'local' | 'supabase'
  testGroupId: string
  userId: string
  assignedBy: string
}): Promise<{ ok: true } | { ok: false; message: string }> {
  if (options.mode === 'local') {
    assignDemoMember({
      testGroupId: options.testGroupId,
      userId: options.userId,
      assignedBy: options.assignedBy,
    })
    return { ok: true }
  }

  const client = getSupabaseClient()
  if (!client) return { ok: false, message: 'Supabase nicht verfügbar.' }

  const { error } = await client.rpc('assign_test_group_member', {
    p_test_group_id: options.testGroupId,
    p_user_id: options.userId,
  })
  if (error) {
    return { ok: false, message: error.message || 'Zuweisen fehlgeschlagen.' }
  }
  return { ok: true }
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
    return { ok: false, message: error.message || 'Entfernen fehlgeschlagen.' }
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
      return { ok: false, message: 'Aktivierung fehlgeschlagen.' }
    }
  }

  const client = getSupabaseClient()
  if (!client) return { ok: false, message: 'Supabase nicht verfügbar.' }

  const { data, error } = await client.rpc('activate_test_group', {
    p_test_group_id: options.testGroupId,
  })

  if (error) {
    const msg = error.message || ''
    if (msg.includes('already_activated')) {
      return { ok: false, message: 'Gruppe ist bereits aktiviert.' }
    }
    if (msg.includes('no_members')) {
      return { ok: false, message: 'Zuerst Mitglieder zuweisen.' }
    }
    return { ok: false, message: msg || 'Aktivierung fehlgeschlagen.' }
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
