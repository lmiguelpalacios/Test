export type TestGroupStatus = 'draft' | 'active' | 'expired'

export interface TestGroup {
  id: string
  organizationId: string
  name: string
  notes: string | null
  createdBy: string
  createdAt: string
  updatedAt: string
  activatedAt: string | null
  ultraEndsAt: string | null
}

export interface TestGroupMember {
  testGroupId: string
  userId: string
  assignedBy: string
  assignedAt: string
  displayName?: string | null
  email?: string | null
  role?: string | null
}

export interface OrgRosterEntry {
  userId: string
  role: string
  displayName: string
  email: string
}

export interface ActivateResult {
  ok: true
  testGroupId: string
  activatedAt: string
  ultraEndsAt: string
  membersGranted: number
}
