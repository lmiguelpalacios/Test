import type { EntitlementGrant } from '../entitlements'
import { buildTestGroupUltraGrant, ultraEndsAtFromActivation } from './duration'
import type {
  ActivateResult,
  OrgRosterEntry,
  PlatformUser,
  TestGroup,
  TestGroupMember,
} from './types'

const GROUPS_KEY = 'fibuflow.demoTestGroups'
const MEMBERS_KEY = 'fibuflow.demoTestGroupMembers'
const GRANTS_KEY = 'fibuflow.demoEntitlementGrants'
const ROSTER_KEY = 'fibuflow.demoOrgRoster'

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

export function readDemoTestGroups(): TestGroup[] {
  return readJson<TestGroup[]>(GROUPS_KEY, [])
}

export function writeDemoTestGroups(groups: TestGroup[]): void {
  writeJson(GROUPS_KEY, groups)
}

export function readDemoTestGroupMembers(): TestGroupMember[] {
  return readJson<TestGroupMember[]>(MEMBERS_KEY, [])
}

export function writeDemoTestGroupMembers(members: TestGroupMember[]): void {
  writeJson(MEMBERS_KEY, members)
}

/** Demo entitlement grants (test_group Ultra, optional Flow) for Preview QA. */
export function readDemoEntitlementGrants(): EntitlementGrant[] {
  return readJson<EntitlementGrant[]>(GRANTS_KEY, [])
}

export function writeDemoEntitlementGrants(grants: EntitlementGrant[]): void {
  writeJson(GRANTS_KEY, grants)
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

export function assignDemoMemberByEmail(options: {
  testGroupId: string
  email: string
  assignedBy: string
}): TestGroupMember {
  const email = options.email.trim().toLowerCase()
  const person = readDemoOrgRoster().find(
    (item) => item.email.trim().toLowerCase() === email,
  )
  if (!person) throw new Error('user_not_found')
  return assignDemoMember({
    testGroupId: options.testGroupId,
    userId: person.userId,
    assignedBy: options.assignedBy,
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

export function assignDemoMember(options: {
  testGroupId: string
  userId: string
  assignedBy: string
  roster?: OrgRosterEntry[]
}): TestGroupMember {
  const roster = options.roster ?? readDemoOrgRoster()
  const person = roster.find((item) => item.userId === options.userId)
  const member: TestGroupMember = {
    testGroupId: options.testGroupId,
    userId: options.userId,
    assignedBy: options.assignedBy,
    assignedAt: new Date().toISOString(),
    displayName: person?.displayName ?? null,
    email: person?.email ?? null,
    role: person?.role ?? null,
  }
  const others = readDemoTestGroupMembers().filter(
    (item) =>
      !(
        item.testGroupId === options.testGroupId &&
        item.userId === options.userId
      ),
  )
  writeDemoTestGroupMembers([...others, member])

  const group = readDemoTestGroups().find((g) => g.id === options.testGroupId)
  if (
    group?.activatedAt &&
    group.ultraEndsAt &&
    Date.parse(group.ultraEndsAt) > Date.now()
  ) {
    upsertDemoEntitlementGrant(
      buildTestGroupUltraGrant({
        id: `tg-${options.testGroupId}-${options.userId}`,
        userId: options.userId,
        organizationId: group.organizationId,
        testGroupId: group.id,
        activatedAt: group.activatedAt,
        ultraEndsAt: group.ultraEndsAt,
      }),
    )
  }

  return member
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

  for (const member of members) {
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
    membersGranted: members.length,
  }
}
