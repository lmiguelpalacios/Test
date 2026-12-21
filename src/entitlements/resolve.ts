import { DEFAULT_PLAN_ID, isPlanId, type PlanId } from '../plans'
import type { EntitlementGrant } from './types'

const PLAN_RANK: Record<PlanId, number> = {
  free: 1,
  flow: 2,
  ultra: 3,
}

export function planRank(planId: PlanId): number {
  return PLAN_RANK[planId]
}

export function hasFullCatalogAccess(planId: PlanId): boolean {
  return planRank(planId) >= planRank('flow')
}

export function isEntitlementActive(
  grant: Pick<EntitlementGrant, 'startsAt' | 'endsAt' | 'revokedAt'>,
  now: Date = new Date(),
): boolean {
  if (grant.revokedAt) return false
  const starts = Date.parse(grant.startsAt)
  if (Number.isNaN(starts) || starts > now.getTime()) return false
  if (!grant.endsAt) return true
  const ends = Date.parse(grant.endsAt)
  if (Number.isNaN(ends)) return false
  return ends > now.getTime()
}

/**
 * Highest active personal or org-scoped grant; otherwise Free.
 * Personal grants (`organizationId == null`) still apply when the app has an
 * active workspace organization_id.
 */
export function resolveEffectivePlan(
  grants: EntitlementGrant[],
  organizationId: string | null,
  now: Date = new Date(),
): PlanId {
  let best: PlanId = DEFAULT_PLAN_ID
  for (const grant of grants) {
    if (!isEntitlementActive(grant, now)) continue
    if (
      grant.organizationId != null &&
      grant.organizationId !== organizationId
    ) {
      continue
    }
    if (planRank(grant.planId) > planRank(best)) {
      best = grant.planId
    }
  }
  return best
}

export function parsePlanId(value: unknown): PlanId | null {
  return typeof value === 'string' && isPlanId(value) ? value : null
}
