import { DEFAULT_PLAN_ID, getPlan, type PlanId } from '../plans'

interface PlanBadgeProps {
  planId?: PlanId
  compact?: boolean
}

/** Visual plan chip. Until entitlements exist, defaults to Free. */
export function PlanBadge({
  planId = DEFAULT_PLAN_ID,
  compact = false,
}: PlanBadgeProps) {
  const plan = getPlan(planId)
  return (
    <span
      className={`plan-badge plan-badge-${plan.id}`}
      title={plan.tagline}
    >
      {compact ? plan.label : `Plan · ${plan.label}`}
    </span>
  )
}
