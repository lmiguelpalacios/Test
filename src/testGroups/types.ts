export type TestGroupStatus = 'draft' | 'active' | 'expired'

export interface TestGroup {
  id: string
  organizationId: string | null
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
  /** Explicit admin intent that this member should receive cohort Ultra. */
  grantUltra: boolean
  /** True when this cohort currently has an active test_group Ultra row. */
  ultraActive?: boolean
  displayName?: string | null
  email?: string | null
  role?: string | null
}

export type AdminUltraStatus = 'active' | 'expired' | 'revoked'

export interface AdminUltraGrant {
  userId: string
  email: string
  startsAt: string
  endsAt: string | null
  revokedAt: string | null
  status: AdminUltraStatus
  grantedBy: string | null
}

export interface PlatformUser {
  userId: string
  email: string
  createdAt: string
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

export type TestGroupApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string }
