import type { EntitlementGrant } from '../entitlements'
import type { TestGroup, TestGroupStatus } from './types'

/** Fixed Ultra window for test-group activation (not Stripe). */
export const TEST_GROUP_ULTRA_MONTHS = 3

/** Add calendar months in UTC (matches Postgres `interval '3 months'` for month-end). */
export function addMonthsUtc(start: Date, months: number): Date {
  const year = start.getUTCFullYear()
  const month = start.getUTCMonth()
  const day = start.getUTCDate()
  const hours = start.getUTCHours()
  const minutes = start.getUTCMinutes()
  const seconds = start.getUTCSeconds()
  const ms = start.getUTCMilliseconds()

  const targetMonth = month + months
  const result = new Date(Date.UTC(year, targetMonth, 1, hours, minutes, seconds, ms))
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate()
  result.setUTCDate(Math.min(day, lastDay))
  return result
}

export function ultraEndsAtFromActivation(
  activatedAt: Date | string,
  months: number = TEST_GROUP_ULTRA_MONTHS,
): Date {
  const start =
    typeof activatedAt === 'string' ? new Date(activatedAt) : activatedAt
  return addMonthsUtc(start, months)
}

export function resolveTestGroupStatus(
  group: Pick<TestGroup, 'activatedAt' | 'ultraEndsAt'>,
  now: Date = new Date(),
): TestGroupStatus {
  if (!group.activatedAt || !group.ultraEndsAt) return 'draft'
  const ends = Date.parse(group.ultraEndsAt)
  if (Number.isNaN(ends) || ends <= now.getTime()) return 'expired'
  return 'active'
}

export function statusLabel(status: TestGroupStatus): string {
  switch (status) {
    case 'draft':
      return 'Entwurf'
    case 'active':
      return 'Aktiv (Ultra)'
    case 'expired':
      return 'Abgelaufen'
  }
}

/** Build a personal Ultra grant row for a test-group activation. */
export function buildTestGroupUltraGrant(options: {
  id: string
  userId: string
  organizationId: string | null
  testGroupId: string
  activatedAt: string
  ultraEndsAt: string
}): EntitlementGrant {
  return {
    id: options.id,
    planId: 'ultra',
    source: 'test_group',
    sourceRef: options.testGroupId,
    organizationId: options.organizationId,
    startsAt: options.activatedAt,
    endsAt: options.ultraEndsAt,
    revokedAt: null,
    userId: options.userId,
  }
}

/** Build a personal Ultra grant row for an individual admin unlock. */
export function buildAdminUltraGrant(options: {
  id: string
  userId: string
  grantedAt: string
  ultraEndsAt: string
}): EntitlementGrant {
  return {
    id: options.id,
    planId: 'ultra',
    source: 'admin_grant',
    sourceRef: options.userId,
    organizationId: null,
    startsAt: options.grantedAt,
    endsAt: options.ultraEndsAt,
    revokedAt: null,
    userId: options.userId,
  }
}
