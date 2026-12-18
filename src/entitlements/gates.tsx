import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { getPlan, type FeatureId, type PlanId } from '../plans'
import { useEntitlement } from './EntitlementContext'
import { claimReasonLabel } from './freeCatalog'

interface FeatureGateProps {
  feature: FeatureId
  children: ReactNode
  /** Shown when the current plan lacks the feature. */
  fallback?: ReactNode
}

/** Renders children only when the active plan includes the feature. */
export function FeatureGate({ feature, children, fallback = null }: FeatureGateProps) {
  const { canAccess } = useEntitlement()
  if (!canAccess(feature)) return <>{fallback}</>
  return <>{children}</>
}

interface UpgradeCalloutProps {
  /** Minimum plan that unlocks the affordance. */
  requiredPlan: Exclude<PlanId, 'free'>
  title?: string
  detail?: string
  compact?: boolean
}

export function UpgradeCallout({
  requiredPlan,
  title,
  detail,
  compact = false,
}: UpgradeCalloutProps) {
  const plan = getPlan(requiredPlan)
  const heading = title ?? `${plan.label} freischalten`
  const body =
    detail ??
    (requiredPlan === 'flow'
      ? 'Mit Flow nutzt du den vollen Katalog und Testgruppen.'
      : 'Ultra schaltet Generator, Diagnose, Hinweise und adaptives Lernen frei.')

  return (
    <aside
      className={`upgrade-callout${compact ? ' upgrade-callout-compact' : ''}`}
      role="note"
    >
      <div className="upgrade-callout-icon" aria-hidden>
        <Lock size={compact ? 14 : 16} />
      </div>
      <div className="upgrade-callout-body">
        <p className="upgrade-callout-title">{heading}</p>
        <p className="upgrade-callout-detail">{body}</p>
        <Link to="/plaene" className="text-link">
          Pläne vergleichen
        </Link>
      </div>
    </aside>
  )
}

interface CatalogLockBadgeProps {
  categoryId: string
  taskId: string
}

/** Inline lock when Free already claimed another task in this category. */
export function CatalogLockBadge({ categoryId, taskId }: CatalogLockBadgeProps) {
  const { hasFullCatalog, canOpenCatalogTask, freeOpens } = useEntitlement()
  if (hasFullCatalog || canOpenCatalogTask(categoryId, taskId)) return null
  const opened = freeOpens[categoryId]
  return (
    <span
      className="catalog-lock-badge"
      title={
        opened
          ? `Free: freigeschaltet ist „${opened}“. ${claimReasonLabel('category_limit')}`
          : claimReasonLabel('category_limit')
      }
    >
      <Lock size={12} aria-hidden />
      Free-Limit
    </span>
  )
}
