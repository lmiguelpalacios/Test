import type { FeatureId, PlanId } from '../plans'

/** Grant origins supported by the schema (Stripe writes land in PR3). */
export type EntitlementSource =
  | 'stripe'
  | 'referral'
  | 'test_group'
  | 'admin_grant'
  | 'manual'

export interface EntitlementGrant {
  id: string
  planId: Exclude<PlanId, 'free'>
  source: EntitlementSource
  sourceRef: string | null
  organizationId: string | null
  startsAt: string
  endsAt: string | null
  revokedAt: string | null
  /** Present on demo grants so per-member upsert/revoke stays isolated. */
  userId?: string | null
}

/** Free: one opened task id per Themenkategorie (theme id). */
export type FreeCatalogOpens = Record<string, string>

export type ClaimReason =
  | 'full_catalog'
  | 'already_claimed'
  | 'claimed'
  | 'category_limit'
  | 'not_authenticated'
  | 'not_org_member'
  | 'invalid_args'
  | 'demo'
  | 'rpc_unavailable'

export interface ClaimResult {
  allowed: boolean
  planId: PlanId
  reason: ClaimReason
  openedTaskId: string | null
}

export interface EntitlementState {
  loading: boolean
  /** Effective plan after stacking active grants (defaults Free). */
  planId: PlanId
  grants: EntitlementGrant[]
  /** categoryId → taskId claimed under Free. */
  freeOpens: FreeCatalogOpens
  /** True when plan is Flow or Ultra (full catalog). */
  hasFullCatalog: boolean
  canAccess: (featureId: FeatureId) => boolean
  /** Free limit helper — true when this task may be opened. */
  canOpenCatalogTask: (categoryId: string, taskId: string) => boolean
  /** Claim/open a Free slot (no-op when Flow/Ultra). */
  claimCatalogTask: (
    categoryId: string,
    taskId: string,
  ) => Promise<ClaimResult>
  refresh: () => Promise<void>
}
