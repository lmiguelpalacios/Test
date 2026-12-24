import { isEntitlementActive } from '../entitlements/resolve'
import type { EntitlementGrant, EntitlementSource } from '../entitlements/types'
import { formatBerlinDate } from './dates'

export type UltraNoticeUnlock = {
  entitlementId: string
  grantStartsAt: string
}

const NOTICE_SOURCES: ReadonlySet<EntitlementSource> = new Set([
  'test_group',
  'admin_grant',
])

const OTHER_ULTRA_SOURCES: ReadonlySet<EntitlementSource> = new Set([
  'stripe',
  'referral',
  'manual',
])

export function grantAppliesToOrg(
  grant: Pick<EntitlementGrant, 'organizationId'>,
  organizationId: string | null,
): boolean {
  return grant.organizationId == null || grant.organizationId === organizationId
}

export function isScopedUltraGrant(
  grant: EntitlementGrant,
  organizationId: string | null,
  now: Date = new Date(),
): boolean {
  return (
    grant.planId === 'ultra' &&
    NOTICE_SOURCES.has(grant.source) &&
    isEntitlementActive(grant, now) &&
    grantAppliesToOrg(grant, organizationId)
  )
}

export function noticeKey(
  grant: Pick<EntitlementGrant, 'id' | 'startsAt'>,
): string {
  return `${grant.id}:${grant.startsAt}`
}

/** Latest end among currently effective unseen scoped Ultra grants. */
export function pickPendingUltraNotice(
  grants: EntitlementGrant[],
  seenKeys: ReadonlySet<string>,
  organizationId: string | null,
  now: Date = new Date(),
): { endsAt: string; keys: string[] } | null {
  const pending = grants.filter(
    (grant) =>
      isScopedUltraGrant(grant, organizationId, now) &&
      Boolean(grant.endsAt) &&
      !seenKeys.has(noticeKey(grant)),
  )
  if (pending.length === 0) return null

  let latest = pending[0]!
  for (const grant of pending) {
    if (Date.parse(grant.endsAt!) > Date.parse(latest.endsAt!)) {
      latest = grant
    }
  }
  return {
    endsAt: latest.endsAt!,
    keys: pending.map(noticeKey),
  }
}

/**
 * End date for /plaene when effective Ultra is only from test_group / admin_grant.
 * Hide the date when another active Ultra source is also present.
 */
export function resolvePlaeneUltraEndDate(
  grants: EntitlementGrant[],
  organizationId: string | null,
  now: Date = new Date(),
): string | null {
  const activeUltra = grants.filter(
    (grant) =>
      grant.planId === 'ultra' &&
      isEntitlementActive(grant, now) &&
      grantAppliesToOrg(grant, organizationId),
  )
  if (activeUltra.length === 0) return null
  if (activeUltra.some((grant) => OTHER_ULTRA_SOURCES.has(grant.source))) {
    return null
  }
  const scoped = activeUltra.filter((grant) => NOTICE_SOURCES.has(grant.source))
  if (scoped.length === 0) return null

  let latest = scoped[0]!
  for (const grant of scoped) {
    if (!grant.endsAt) continue
    if (!latest.endsAt || Date.parse(grant.endsAt) > Date.parse(latest.endsAt)) {
      latest = grant
    }
  }
  return formatBerlinDate(latest.endsAt)
}
