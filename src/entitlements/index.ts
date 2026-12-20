export { EntitlementProvider, useEntitlement } from './EntitlementContext'
export {
  CatalogLockBadge,
  FeatureGate,
  UpgradeCallout,
} from './gates'
export {
  canOpenCatalogTask,
  claimCatalogTaskLocal,
  claimReasonLabel,
  openedTaskForCategory,
} from './freeCatalog'
export {
  hasFullCatalogAccess,
  isEntitlementActive,
  parsePlanId,
  planRank,
  resolveEffectivePlan,
} from './resolve'
export { DEBUG_PLAN_KEY } from './localStore'
export { demoGrantsForSession } from './sessionGrants'
export type {
  ClaimReason,
  ClaimResult,
  EntitlementGrant,
  EntitlementSource,
  EntitlementState,
  FreeCatalogOpens,
} from './types'
