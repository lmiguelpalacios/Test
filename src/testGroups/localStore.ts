import type { EntitlementGrant } from '../entitlements'
import {
  buildAdminUltraGrant,
  buildTestGroupUltraGrant,
  ultraEndsAtFromActivation,
} from './duration'
import type {
  ActivateResult,
  AdminUltraGrant,
  AdminUltraStatus,
  OrgRosterEntry,
  PlatformUser,
  TestGroup,
  TestGroupMember,
} from './types'

const GROUPS_KEY = 'fibuflow.demoTestGroups'
const MEMBERS_KEY = 'fibuflow.demoTestGroupMembers'
const GRANTS_KEY = 'fibuflow.demoEntitlementGrants'
const ROSTER_KEY = 'fibuflow.demoOrgRoster'
const ADMIN_ULTRA_META_KEY = 'fibuflow.demoAdminUltraMeta'

type KvStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

let storageOverride: KvStorage | null = null

/** Test helper — inject memory storage under Vitest node env. */
export function setDemoTestGroupStorage(storage: KvStorage | null): void {
  storageOverride = storage
}

function getStorage(): KvStorage | null {
  if (storageOverride) return storageOverride
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage
    }
  } catch {
    /* ignore */
  }
  return null
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function readJson<T>(key: string, fallback: T): T {
  const storage = getStorage()
  if (!storage) return fallback
  return safeParse<T>(storage.getItem(key), fallback)
}

function writeJson(key: string, value: unknown): void {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.setItem(key, JSON.stringify(value))
  } catch {
    /* ignore */
  }
}

/** Legacy demo members without the flag keep today's Ultra access. */
export function demoMemberWantsUltra(
  member: Pick<TestGroupMember, 'grantUltra'> | { grantUltra?: boolean },
): boolean {
  return member.grantUltra !== false
}

function normalizeMember(raw: TestGroupMember): TestGroupMember {
  return {
    ...raw,
    grantUltra: demoMemberWantsUltra(raw),
  }
}

export function readDemoTestGroups(): TestGroup[] {
  return readJson<TestGroup[]>(GROUPS_KEY, [])
}

export function writeDemoTestGroups(groups: TestGroup[]): void {
  writeJson(GROUPS_KEY, groups)
}

export function readDemoTestGroupMembers(): TestGroupMember[] {
  return readJson<TestGroupMember[]>(MEMBERS_KEY, []).map(normalizeMember)
}

export function writeDemoTestGroupMembers(members: TestGroupMember[]): void {
  writeJson(MEMBERS_KEY, members)
}

/** Demo entitlement grants (test_group / admin_grant Ultra, optional Flow). */
export function readDemoEntitlementGrants(): EntitlementGrant[] {
  return readJson<EntitlementGrant[]>(GRANTS_KEY, [])
}

export function writeDemoEntitlementGrants(grants: EntitlementGrant[]): void {
  writeJson(GRANTS_KEY, grants)
}

type AdminUltraMeta = Record<string, { grantedBy: string; updatedAt: string }>

function readAdminUltraMeta(): AdminUltraMeta {
  return readJson<AdminUltraMeta>(ADMIN_ULTRA_META_KEY, {})
}

function writeAdminUltraMeta(meta: AdminUltraMeta): void {
  writeJson(ADMIN_ULTRA_META_KEY, meta)
}

function demoGrantUserId(grant: EntitlementGrant): string | null {
  if (typeof grant.userId === 'string' && grant.userId.length > 0) {
    return grant.userId
  }
  return null
}

function sameDemoGrantKey(
  item: EntitlementGrant,
  grant: EntitlementGrant,
): boolean {
  const itemUser = demoGrantUserId(item)
  const grantUser = demoGrantUserId(grant)
  return (
    itemUser != null &&
    grantUser != null &&
    itemUser === grantUser &&
    item.source === grant.source &&
    item.sourceRef === grant.sourceRef &&
    item.planId === grant.planId
  )
}

export function upsertDemoEntitlementGrant(grant: EntitlementGrant): void {
  const existing = readDemoEntitlementGrants()
  const next = existing.filter(
    (item) => !(sameDemoGrantKey(item, grant) && !item.revokedAt),
  )
  next.push(grant)
  writeDemoEntitlementGrants(next)
}

export function revokeDemoTestGroupGrant(
  userId: string,
  testGroupId: string,
): void {
  const now = new Date().toISOString()
  const next = readDemoEntitlementGrants().map((grant) => {
    if (
      grant.source === 'test_group' &&
      grant.sourceRef === testGroupId &&
      grant.planId === 'ultra' &&
      !grant.revokedAt &&
      demoGrantUserId(grant) === userId
    ) {
      return { ...grant, revokedAt: now }
    }
    return grant
  })
  writeDemoEntitlementGrants(next)
}

function isGrantCurrentlyActive(
  grant: EntitlementGrant,
  nowMs: number = Date.now(),
): boolean {
  if (grant.revokedAt) return false
  const starts = Date.parse(grant.startsAt)
  if (Number.isNaN(starts) || starts > nowMs) return false
  if (!grant.endsAt) return true
  const ends = Date.parse(grant.endsAt)
  if (Number.isNaN(ends)) return false
  return ends > nowMs
}

function adminUltraStatus(
  grant: EntitlementGrant,
  nowMs: number = Date.now(),
): AdminUltraStatus {
  if (grant.revokedAt) return 'revoked'
  if (isGrantCurrentlyActive(grant, nowMs)) return 'active'
  return 'expired'
}

export function readDemoOrgRoster(): OrgRosterEntry[] {
  const stored = readJson<OrgRosterEntry[]>(ROSTER_KEY, [])
  if (stored.length > 0) return stored
  // Seed a tiny demo roster so Preview QA can assign without Supabase.
  return [
    {
      userId: 'demo-student-1',
      role: 'student',
      displayName: 'Alex Schüler',
      email: 'alex@demo.fibuflow',
    },
    {
      userId: 'demo-student-2',
      role: 'student',
      displayName: 'Sam Lernende',
      email: 'sam@demo.fibuflow',
    },
    {
      userId: 'demo-teacher-1',
      role: 'teacher',
      displayName: 'Taylor Lehrkraft',
      email: 'taylor@demo.fibuflow',
    },
  ]
}

export function searchDemoPlatformUsers(query: string): PlatformUser[] {
  const needle = query.trim().toLowerCase()
  return readDemoOrgRoster()
    .filter((person) => !needle || person.email.toLowerCase().includes(needle))
    .map((person) => ({
      userId: person.userId,
      email: person.email,
      createdAt: '2026-01-01T00:00:00.000Z',
    }))
}

function resolveDemoUserByEmail(email: string): OrgRosterEntry {
  const needle = email.trim().toLowerCase()
  const person = readDemoOrgRoster().find(
    (item) => item.email.trim().toLowerCase() === needle,
  )
  if (!person) throw new Error('user_not_found')
  return person
}

export function assignDemoMemberByEmail(options: {
  testGroupId: string
  email: string
  assignedBy: string
  grantUltra: boolean
}): TestGroupMember {
  const person = resolveDemoUserByEmail(options.email)
  return assignDemoMember({
    testGroupId: options.testGroupId,
    userId: person.userId,
    assignedBy: options.assignedBy,
    grantUltra: options.grantUltra,
  })
}

export function createDemoTestGroup(options: {
  organizationId: string | null
  name: string
  notes?: string | null
  createdBy: string
}): TestGroup {
  const now = new Date().toISOString()
  const group: TestGroup = {
    id: crypto.randomUUID(),
    organizationId: options.organizationId,
    name: options.name.trim(),
    notes: options.notes?.trim() || null,
    createdBy: options.createdBy,
    createdAt: now,
    updatedAt: now,
    activatedAt: null,
    ultraEndsAt: null,
  }
  writeDemoTestGroups([...readDemoTestGroups(), group])
  return group
}

function grantDemoMemberUltraIfActive(
  group: TestGroup,
  userId: string,
): void {
  if (
    group.activatedAt &&
    group.ultraEndsAt &&
    Date.parse(group.ultraEndsAt) > Date.now()
  ) {
    upsertDemoEntitlementGrant(
      buildTestGroupUltraGrant({
        id: `tg-${group.id}-${userId}`,
        userId,
        organizationId: group.organizationId,
        testGroupId: group.id,
        activatedAt: group.activatedAt,
        ultraEndsAt: group.ultraEndsAt,
      }),
    )
  }
}

export function assignDemoMember(options: {
  testGroupId: string
  userId: string
  assignedBy: string
  grantUltra: boolean
  roster?: OrgRosterEntry[]
}): TestGroupMember {
  const roster = options.roster ?? readDemoOrgRoster()
  const person = roster.find((item) => item.userId === options.userId)
  const existing = readDemoTestGroupMembers().find(
    (item) =>
      item.testGroupId === options.testGroupId &&
      item.userId === options.userId,
  )
  if (existing) {
    // Re-adding must not silently change the stored Ultra choice.
    return existing
  }

  const member: TestGroupMember = {
    testGroupId: options.testGroupId,
    userId: options.userId,
    assignedBy: options.assignedBy,
    assignedAt: new Date().toISOString(),
    grantUltra: options.grantUltra === true,
    displayName: person?.displayName ?? null,
    email: person?.email ?? null,
    role: person?.role ?? null,
  }
  writeDemoTestGroupMembers([...readDemoTestGroupMembers(), member])

  const group = readDemoTestGroups().find((g) => g.id === options.testGroupId)
  if (group && member.grantUltra) {
    grantDemoMemberUltraIfActive(group, options.userId)
  }

  return member
}

export function setDemoMemberUltra(options: {
  testGroupId: string
  userId: string
  grantUltra: boolean
}): TestGroupMember {
  const members = readDemoTestGroupMembers()
  const index = members.findIndex(
    (item) =>
      item.testGroupId === options.testGroupId &&
      item.userId === options.userId,
  )
  if (index < 0) throw new Error('not_found')

  const nextMember: TestGroupMember = {
    ...members[index]!,
    grantUltra: options.grantUltra === true,
  }
  const next = [...members]
  next[index] = nextMember
  writeDemoTestGroupMembers(next)

  const group = readDemoTestGroups().find((g) => g.id === options.testGroupId)
  if (!group) throw new Error('not_found')

  if (nextMember.grantUltra) {
    grantDemoMemberUltraIfActive(group, options.userId)
  } else {
    revokeDemoTestGroupGrant(options.userId, options.testGroupId)
  }

  return nextMember
}

export function unassignDemoMember(
  testGroupId: string,
  userId: string,
): void {
  writeDemoTestGroupMembers(
    readDemoTestGroupMembers().filter(
      (item) =>
        !(item.testGroupId === testGroupId && item.userId === userId),
    ),
  )
  revokeDemoTestGroupGrant(userId, testGroupId)
}

export function activateDemoTestGroup(
  testGroupId: string,
  now: Date = new Date(),
): ActivateResult {
  const groups = readDemoTestGroups()
  const index = groups.findIndex((item) => item.id === testGroupId)
  if (index < 0) throw new Error('not_found')
  const group = groups[index]!
  if (group.activatedAt) throw new Error('already_activated')

  const members = readDemoTestGroupMembers().filter(
    (item) => item.testGroupId === testGroupId,
  )
  if (members.length === 0) throw new Error('no_members')

  const ultraMembers = members.filter((item) => demoMemberWantsUltra(item))
  if (ultraMembers.length === 0) throw new Error('no_ultra_members')

  const activatedAt = now.toISOString()
  const ultraEndsAt = ultraEndsAtFromActivation(now).toISOString()
  const next: TestGroup = {
    ...group,
    activatedAt,
    ultraEndsAt,
    updatedAt: activatedAt,
  }
  const updated = [...groups]
  updated[index] = next
  writeDemoTestGroups(updated)

  for (const member of ultraMembers) {
    upsertDemoEntitlementGrant(
      buildTestGroupUltraGrant({
        id: `tg-${testGroupId}-${member.userId}`,
        userId: member.userId,
        organizationId: group.organizationId,
        testGroupId,
        activatedAt,
        ultraEndsAt,
      }),
    )
  }

  return {
    ok: true,
    testGroupId,
    activatedAt,
    ultraEndsAt,
    membersGranted: ultraMembers.length,
  }
}

function latestAdminGrant(userId: string): EntitlementGrant | null {
  const rows = readDemoEntitlementGrants().filter(
    (grant) =>
      grant.source === 'admin_grant' &&
      grant.planId === 'ultra' &&
      demoGrantUserId(grant) === userId,
  )
  if (rows.length === 0) return null
  const active = rows.filter((grant) => !grant.revokedAt)
  const pool = active.length > 0 ? active : rows
  return [...pool].sort(
    (a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt),
  )[0]!
}

export function grantDemoAdminUltra(options: {
  userId: string
  grantedBy: string
  now?: Date
}): { alreadyActive: boolean; grant: EntitlementGrant } {
  const now = options.now ?? new Date()
  const existing = latestAdminGrant(options.userId)
  if (existing && isGrantCurrentlyActive(existing, now.getTime())) {
    return { alreadyActive: true, grant: existing }
  }

  const grantedAt = now.toISOString()
  const ultraEndsAt = ultraEndsAtFromActivation(now).toISOString()
  const grant = buildAdminUltraGrant({
    id: `ag-${options.userId}-${grantedAt}`,
    userId: options.userId,
    grantedAt,
    ultraEndsAt,
  })

  if (existing && !existing.revokedAt) {
    const next = readDemoEntitlementGrants().map((item) =>
      item.id === existing.id ? { ...grant, id: existing.id } : item,
    )
    writeDemoEntitlementGrants(next)
  } else {
    writeDemoEntitlementGrants([...readDemoEntitlementGrants(), grant])
  }

  const meta = readAdminUltraMeta()
  meta[options.userId] = { grantedBy: options.grantedBy, updatedAt: grantedAt }
  writeAdminUltraMeta(meta)
  return { alreadyActive: false, grant }
}

export function grantDemoAdminUltraByEmail(options: {
  email: string
  grantedBy: string
  now?: Date
}): { alreadyActive: boolean; grant: EntitlementGrant; email: string } {
  const person = resolveDemoUserByEmail(options.email)
  const result = grantDemoAdminUltra({
    userId: person.userId,
    grantedBy: options.grantedBy,
    now: options.now,
  })
  return { ...result, email: person.email }
}

export function revokeDemoAdminUltra(userId: string): boolean {
  const now = new Date().toISOString()
  let revoked = false
  const next = readDemoEntitlementGrants().map((grant) => {
    if (
      grant.source === 'admin_grant' &&
      grant.planId === 'ultra' &&
      !grant.revokedAt &&
      demoGrantUserId(grant) === userId
    ) {
      revoked = true
      return { ...grant, revokedAt: now }
    }
    return grant
  })
  writeDemoEntitlementGrants(next)
  return revoked
}

export function listDemoAdminUltraGrants(): AdminUltraGrant[] {
  const roster = readDemoOrgRoster()
  const meta = readAdminUltraMeta()
  const byUser = new Map<string, EntitlementGrant>()
  for (const grant of readDemoEntitlementGrants()) {
    if (grant.source !== 'admin_grant' || grant.planId !== 'ultra') continue
    const userId = demoGrantUserId(grant)
    if (!userId) continue
    const prev = byUser.get(userId)
    if (!prev) {
      byUser.set(userId, grant)
      continue
    }
    const prevLive = !prev.revokedAt
    const nextLive = !grant.revokedAt
    if (nextLive && !prevLive) {
      byUser.set(userId, grant)
    } else if (nextLive === prevLive && Date.parse(grant.startsAt) >= Date.parse(prev.startsAt)) {
      byUser.set(userId, grant)
    }
  }

  return [...byUser.entries()]
    .map(([userId, grant]) => {
      const person = roster.find((item) => item.userId === userId)
      return {
        userId,
        email: person?.email ?? userId,
        startsAt: grant.startsAt,
        endsAt: grant.endsAt,
        revokedAt: grant.revokedAt,
        status: adminUltraStatus(grant),
        grantedBy: meta[userId]?.grantedBy ?? null,
      }
    })
    .sort((a, b) => a.email.localeCompare(b.email))
}
