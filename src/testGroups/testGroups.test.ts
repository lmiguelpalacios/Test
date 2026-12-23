import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { resolveEffectivePlan, type EntitlementGrant } from '../entitlements'
import {
  TEST_GROUP_ULTRA_MONTHS,
  addMonthsUtc,
  buildTestGroupUltraGrant,
  resolveTestGroupStatus,
  ultraEndsAtFromActivation,
} from './duration'
import {
  activateDemoTestGroup,
  assignDemoMember,
  assignDemoMemberByEmail,
  createDemoTestGroup,
  grantDemoAdminUltra,
  listDemoAdminUltraGrants,
  readDemoEntitlementGrants,
  readDemoTestGroupMembers,
  readDemoTestGroups,
  revokeDemoAdminUltra,
  searchDemoPlatformUsers,
  setDemoMemberUltra,
  setDemoTestGroupStorage,
  unassignDemoMember,
  writeDemoEntitlementGrants,
  writeDemoTestGroupMembers,
  writeDemoTestGroups,
} from './localStore'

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

function flowGrant(id = 'flow-1'): EntitlementGrant {
  return {
    id,
    planId: 'flow',
    source: 'stripe',
    sourceRef: 'cs_test_flow',
    organizationId: null,
    startsAt: '2026-01-01T00:00:00.000Z',
    endsAt: null,
    revokedAt: null,
  }
}

describe('test group Ultra duration', () => {
  it('uses a fixed 3-month window from activation', () => {
    expect(TEST_GROUP_ULTRA_MONTHS).toBe(3)
    const start = new Date('2026-01-15T12:00:00.000Z')
    const ends = ultraEndsAtFromActivation(start)
    expect(ends.toISOString()).toBe('2026-04-15T12:00:00.000Z')
  })

  it('clamps month-end days like Postgres interval months', () => {
    const start = new Date('2026-01-31T10:00:00.000Z')
    expect(addMonthsUtc(start, 1).toISOString()).toBe(
      '2026-02-28T10:00:00.000Z',
    )
  })

  it('resolves draft → active → expired', () => {
    expect(
      resolveTestGroupStatus({ activatedAt: null, ultraEndsAt: null }),
    ).toBe('draft')
    expect(
      resolveTestGroupStatus(
        {
          activatedAt: '2026-01-01T00:00:00.000Z',
          ultraEndsAt: '2026-04-01T00:00:00.000Z',
        },
        new Date('2026-02-01T00:00:00.000Z'),
      ),
    ).toBe('active')
    expect(
      resolveTestGroupStatus(
        {
          activatedAt: '2026-01-01T00:00:00.000Z',
          ultraEndsAt: '2026-04-01T00:00:00.000Z',
        },
        new Date('2026-05-01T00:00:00.000Z'),
      ),
    ).toBe('expired')
  })
})

describe('Flow persists after test Ultra; Stripe cancel independent', () => {
  it('falls back to Flow when test_group Ultra expires', () => {
    const activatedAt = '2026-01-01T00:00:00.000Z'
    const ultraEndsAt = '2026-04-01T00:00:00.000Z'
    const grants: EntitlementGrant[] = [
      flowGrant(),
      buildTestGroupUltraGrant({
        id: 'tg-1',
        userId: 'u1',
        organizationId: 'org-a',
        testGroupId: 'group-1',
        activatedAt,
        ultraEndsAt,
      }),
    ]

    expect(
      resolveEffectivePlan(grants, 'org-a', new Date('2026-02-01T00:00:00.000Z')),
    ).toBe('ultra')
    expect(
      resolveEffectivePlan(grants, 'org-a', new Date('2026-05-01T00:00:00.000Z')),
    ).toBe('flow')
  })

  it('applies personal test-group Ultra even with an active workspace org', () => {
    const grants: EntitlementGrant[] = [
      buildTestGroupUltraGrant({
        id: 'tg-personal',
        userId: 'u1',
        organizationId: null,
        testGroupId: 'group-1',
        activatedAt: '2026-01-01T00:00:00.000Z',
        ultraEndsAt: '2026-04-01T00:00:00.000Z',
      }),
    ]
    expect(
      resolveEffectivePlan(
        grants,
        'personal-workspace',
        new Date('2026-02-01T00:00:00.000Z'),
      ),
    ).toBe('ultra')
  })

  it('Stripe Ultra revoke leaves test_group Ultra intact', () => {
    const grants: EntitlementGrant[] = [
      {
        id: 'stripe-ultra',
        planId: 'ultra',
        source: 'stripe',
        sourceRef: 'sub_123',
        organizationId: null,
        startsAt: '2026-01-01T00:00:00.000Z',
        endsAt: '2026-02-01T00:00:00.000Z',
        revokedAt: '2026-01-15T00:00:00.000Z',
      },
      buildTestGroupUltraGrant({
        id: 'tg-ultra',
        userId: 'u1',
        organizationId: null,
        testGroupId: 'group-1',
        activatedAt: '2026-01-01T00:00:00.000Z',
        ultraEndsAt: '2026-04-01T00:00:00.000Z',
      }),
    ]

    expect(
      resolveEffectivePlan(grants, null, new Date('2026-02-01T00:00:00.000Z')),
    ).toBe('ultra')
  })

  it('revoking only test_group Ultra keeps Stripe Flow', () => {
    const grants: EntitlementGrant[] = [
      flowGrant(),
      {
        ...buildTestGroupUltraGrant({
          id: 'tg-ultra',
          userId: 'u1',
          organizationId: null,
          testGroupId: 'group-1',
          activatedAt: '2026-01-01T00:00:00.000Z',
          ultraEndsAt: '2026-04-01T00:00:00.000Z',
        }),
        revokedAt: '2026-02-01T00:00:00.000Z',
      },
    ]
    expect(
      resolveEffectivePlan(grants, null, new Date('2026-02-15T00:00:00.000Z')),
    ).toBe('flow')
  })
})

describe('demo local activation', () => {
  beforeEach(() => {
    setDemoTestGroupStorage(createMemoryStorage())
  })

  afterEach(() => {
    writeDemoTestGroups([])
    writeDemoTestGroupMembers([])
    writeDemoEntitlementGrants([])
    setDemoTestGroupStorage(null)
  })

  it('creates, assigns, activates Ultra for 3 months', () => {
    const group = createDemoTestGroup({
      organizationId: 'demo-org',
      name: 'Kohorte A',
      createdBy: 'demo-admin',
    })
    assignDemoMember({
      testGroupId: group.id,
      userId: 'demo-student-1',
      assignedBy: 'demo-admin',
      grantUltra: true,
    })

    const activatedAt = new Date('2026-03-10T08:00:00.000Z')
    const result = activateDemoTestGroup(group.id, activatedAt)
    expect(result.membersGranted).toBe(1)
    expect(result.ultraEndsAt).toBe('2026-06-10T08:00:00.000Z')

    const grants = readDemoEntitlementGrants()
    expect(grants).toHaveLength(1)
    expect(grants[0]?.source).toBe('test_group')
    expect(grants[0]?.planId).toBe('ultra')
    expect(grants[0]?.endsAt).toBe(result.ultraEndsAt)
  })

  it('unassign after activation revokes only test_group Ultra', () => {
    writeDemoEntitlementGrants([flowGrant()])
    const group = createDemoTestGroup({
      organizationId: 'demo-org',
      name: 'Kohorte B',
      createdBy: 'demo-admin',
    })
    assignDemoMember({
      testGroupId: group.id,
      userId: 'demo-student-1',
      assignedBy: 'demo-admin',
      grantUltra: true,
    })
    activateDemoTestGroup(group.id, new Date('2026-03-01T00:00:00.000Z'))
    unassignDemoMember(group.id, 'demo-student-1')

    const grants = readDemoEntitlementGrants()
    const flow = grants.find((g) => g.planId === 'flow')
    const ultra = grants.find((g) => g.planId === 'ultra')
    expect(flow?.revokedAt).toBeNull()
    expect(ultra?.revokedAt).toBeTruthy()
    expect(
      resolveEffectivePlan(grants, null, new Date('2026-03-15T00:00:00.000Z')),
    ).toBe('flow')
  })

  it('keeps a grant per member and revokes only the removed user', () => {
    const group = createDemoTestGroup({
      organizationId: 'demo-org',
      name: 'Kohorte C',
      createdBy: 'demo-admin',
    })
    assignDemoMember({
      testGroupId: group.id,
      userId: 'demo-student-1',
      assignedBy: 'demo-admin',
      grantUltra: true,
    })
    assignDemoMember({
      testGroupId: group.id,
      userId: 'demo-student-2',
      assignedBy: 'demo-admin',
      grantUltra: true,
    })
    activateDemoTestGroup(group.id, new Date('2026-03-01T00:00:00.000Z'))

    const afterActivate = readDemoEntitlementGrants().filter(
      (item) => item.planId === 'ultra' && !item.revokedAt,
    )
    expect(afterActivate).toHaveLength(2)
    expect(afterActivate.map((item) => item.userId).sort()).toEqual([
      'demo-student-1',
      'demo-student-2',
    ])

    unassignDemoMember(group.id, 'demo-student-1')
    const afterRemove = readDemoEntitlementGrants().filter(
      (item) => item.planId === 'ultra',
    )
    const revoked = afterRemove.find((item) => item.userId === 'demo-student-1')
    const kept = afterRemove.find((item) => item.userId === 'demo-student-2')
    expect(revoked?.revokedAt).toBeTruthy()
    expect(kept?.revokedAt).toBeNull()
  })

  it('assigns demo members by trimmed case-insensitive email', () => {
    const group = createDemoTestGroup({
      organizationId: null,
      name: 'Mail Kohorte',
      createdBy: 'demo-admin',
    })
    const member = assignDemoMemberByEmail({
      testGroupId: group.id,
      email: '  ALEX@demo.fibuflow ',
      assignedBy: 'demo-admin',
      grantUltra: false,
    })
    expect(member.userId).toBe('demo-student-1')
    expect(searchDemoPlatformUsers('sam@demo').map((item) => item.email)).toEqual([
      'sam@demo.fibuflow',
    ])
    expect(() =>
      assignDemoMemberByEmail({
        testGroupId: group.id,
        email: 'missing@demo.fibuflow',
        assignedBy: 'demo-admin',
        grantUltra: true,
      }),
    ).toThrow('user_not_found')
  })
})

describe('per-member Ultra choice and individual unlock', () => {
  beforeEach(() => {
    setDemoTestGroupStorage(createMemoryStorage())
  })

  afterEach(() => {
    writeDemoTestGroups([])
    writeDemoTestGroupMembers([])
    writeDemoEntitlementGrants([])
    setDemoTestGroupStorage(null)
  })

  it('activates Ultra only for members flagged for Ultra', () => {
    const group = createDemoTestGroup({
      organizationId: null,
      name: 'Gemischt',
      createdBy: 'demo-admin',
    })
    assignDemoMember({
      testGroupId: group.id,
      userId: 'demo-student-1',
      assignedBy: 'demo-admin',
      grantUltra: true,
    })
    assignDemoMember({
      testGroupId: group.id,
      userId: 'demo-student-2',
      assignedBy: 'demo-admin',
      grantUltra: false,
    })

    const result = activateDemoTestGroup(
      group.id,
      new Date('2026-03-01T00:00:00.000Z'),
    )
    expect(result.membersGranted).toBe(1)
    const grants = readDemoEntitlementGrants().filter(
      (item) => item.planId === 'ultra' && !item.revokedAt,
    )
    expect(grants).toHaveLength(1)
    expect(grants[0]?.userId).toBe('demo-student-1')
    expect(grants[0]?.source).toBe('test_group')
  })

  it('refuses activation when nobody is flagged for Ultra', () => {
    const group = createDemoTestGroup({
      organizationId: null,
      name: 'Ohne Ultra',
      createdBy: 'demo-admin',
    })
    assignDemoMember({
      testGroupId: group.id,
      userId: 'demo-student-1',
      assignedBy: 'demo-admin',
      grantUltra: false,
    })
    expect(() => activateDemoTestGroup(group.id)).toThrow('no_ultra_members')
  })

  it('does not change Ultra choice when re-adding an existing member', () => {
    const group = createDemoTestGroup({
      organizationId: null,
      name: 'Readd',
      createdBy: 'demo-admin',
    })
    assignDemoMember({
      testGroupId: group.id,
      userId: 'demo-student-1',
      assignedBy: 'demo-admin',
      grantUltra: false,
    })
    const again = assignDemoMember({
      testGroupId: group.id,
      userId: 'demo-student-1',
      assignedBy: 'demo-admin',
      grantUltra: true,
    })
    expect(again.grantUltra).toBe(false)
    expect(readDemoTestGroupMembers()[0]?.grantUltra).toBe(false)
  })

  it('toggles Ultra before and after activation', () => {
    const group = createDemoTestGroup({
      organizationId: null,
      name: 'Toggle',
      createdBy: 'demo-admin',
    })
    assignDemoMember({
      testGroupId: group.id,
      userId: 'demo-student-1',
      assignedBy: 'demo-admin',
      grantUltra: false,
    })
    setDemoMemberUltra({
      testGroupId: group.id,
      userId: 'demo-student-1',
      grantUltra: true,
    })
    activateDemoTestGroup(group.id, new Date())
    expect(
      readDemoEntitlementGrants().some(
        (item) => item.userId === 'demo-student-1' && !item.revokedAt,
      ),
    ).toBe(true)

    setDemoMemberUltra({
      testGroupId: group.id,
      userId: 'demo-student-1',
      grantUltra: false,
    })
    const afterOff = readDemoEntitlementGrants().find(
      (item) => item.source === 'test_group' && item.userId === 'demo-student-1',
    )
    expect(afterOff?.revokedAt).toBeTruthy()

    setDemoMemberUltra({
      testGroupId: group.id,
      userId: 'demo-student-1',
      grantUltra: true,
    })
    const afterOn = readDemoEntitlementGrants().filter(
      (item) =>
        item.source === 'test_group' &&
        item.userId === 'demo-student-1' &&
        !item.revokedAt,
    )
    expect(afterOn).toHaveLength(1)
    expect(afterOn[0]?.endsAt).toBe(
      readDemoTestGroups().find((item) => item.id === group.id)?.ultraEndsAt,
    )
  })

  it('grants individual Ultra without extending an active window', () => {
    const first = grantDemoAdminUltra({
      userId: 'demo-student-1',
      grantedBy: 'demo-admin',
      now: new Date('2026-03-01T00:00:00.000Z'),
    })
    expect(first.alreadyActive).toBe(false)
    expect(first.grant.source).toBe('admin_grant')
    expect(first.grant.endsAt).toBe('2026-06-01T00:00:00.000Z')

    const second = grantDemoAdminUltra({
      userId: 'demo-student-1',
      grantedBy: 'demo-admin',
      now: new Date('2026-03-10T00:00:00.000Z'),
    })
    expect(second.alreadyActive).toBe(true)
    expect(second.grant.endsAt).toBe('2026-06-01T00:00:00.000Z')
    expect(
      readDemoEntitlementGrants().filter(
        (item) => item.source === 'admin_grant' && !item.revokedAt,
      ),
    ).toHaveLength(1)
  })

  it('re-grants individual Ultra after revoke and after expiry', () => {
    grantDemoAdminUltra({
      userId: 'demo-student-1',
      grantedBy: 'demo-admin',
      now: new Date('2026-03-01T00:00:00.000Z'),
    })
    expect(revokeDemoAdminUltra('demo-student-1')).toBe(true)
    const afterRevoke = grantDemoAdminUltra({
      userId: 'demo-student-1',
      grantedBy: 'demo-admin',
      now: new Date('2026-03-15T00:00:00.000Z'),
    })
    expect(afterRevoke.alreadyActive).toBe(false)
    expect(afterRevoke.grant.endsAt).toBe('2026-06-15T00:00:00.000Z')

    const expired = grantDemoAdminUltra({
      userId: 'demo-student-2',
      grantedBy: 'demo-admin',
      now: new Date('2026-01-01T00:00:00.000Z'),
    })
    expect(expired.grant.endsAt).toBe('2026-04-01T00:00:00.000Z')
    const listedExpired = listDemoAdminUltraGrants().find(
      (item) => item.userId === 'demo-student-2',
    )
    expect(listedExpired?.status).toBe('expired')

    const afterExpiry = grantDemoAdminUltra({
      userId: 'demo-student-2',
      grantedBy: 'demo-admin',
      now: new Date('2026-05-01T00:00:00.000Z'),
    })
    expect(afterExpiry.alreadyActive).toBe(false)
    expect(afterExpiry.grant.startsAt).toBe('2026-05-01T00:00:00.000Z')
    expect(afterExpiry.grant.endsAt).toBe('2026-08-01T00:00:00.000Z')
  })

  it('keeps Stripe and other sources when revoking group or individual Ultra', () => {
    writeDemoEntitlementGrants([
      {
        id: 'stripe-ultra',
        planId: 'ultra',
        source: 'stripe',
        sourceRef: 'sub_keep',
        organizationId: null,
        startsAt: '2026-03-01T00:00:00.000Z',
        endsAt: '2026-04-01T00:00:00.000Z',
        revokedAt: null,
        userId: 'demo-student-1',
      },
    ])
    grantDemoAdminUltra({
      userId: 'demo-student-1',
      grantedBy: 'demo-admin',
      now: new Date('2026-03-01T00:00:00.000Z'),
    })
    const group = createDemoTestGroup({
      organizationId: null,
      name: 'Isolation',
      createdBy: 'demo-admin',
    })
    assignDemoMember({
      testGroupId: group.id,
      userId: 'demo-student-1',
      assignedBy: 'demo-admin',
      grantUltra: true,
    })
    activateDemoTestGroup(group.id, new Date('2026-03-01T00:00:00.000Z'))

    unassignDemoMember(group.id, 'demo-student-1')
    revokeDemoAdminUltra('demo-student-1')

    const grants = readDemoEntitlementGrants()
    expect(grants.find((item) => item.source === 'stripe')?.revokedAt).toBeNull()
    expect(
      grants.find((item) => item.source === 'test_group')?.revokedAt,
    ).toBeTruthy()
    expect(
      grants.find((item) => item.source === 'admin_grant')?.revokedAt,
    ).toBeTruthy()
    expect(
      resolveEffectivePlan(grants, null, new Date('2026-03-15T00:00:00.000Z')),
    ).toBe('ultra')
  })
})
