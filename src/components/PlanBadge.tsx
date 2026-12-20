import { useEntitlement } from '../entitlements'
import { DEFAULT_PLAN_ID, getPlan, type PlanId } from '../plans'

interface PlanBadgeProps {
  planId?: PlanId
  compact?: boolean
}

/** Visual plan chip — uses live entitlement when planId omitted. */
export function PlanBadge({ planId, compact = false }: PlanBadgeProps) {
  const entitlement = useEntitlement()
  const resolved = planId ?? entitlement.planId ?? DEFAULT_PLAN_ID
  const plan = getPlan(resolved)
  return (
    <span
      className={`plan-badge plan-badge-${plan.id}`}
      title={plan.tagline}
    >
      {compact ? plan.label : `Plan · ${plan.label}`}
    </span>
  )
}
