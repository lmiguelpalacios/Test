export {
  attributeReferral,
  demoSimulateFriendPurchase,
  demoSimulateFriendRefund,
  ensureReferralCode,
  fetchReferralAudit,
  fetchReferralDashboard,
} from './api'
export {
  buildReferralShareUrl,
  captureReferralCodeFromSearch,
  clearPendingReferralCode,
  normalizeReferralCode,
  readPendingReferralCode,
} from './capture'
export {
  REFERRAL_ULTRA_MONTHS,
  buildReferralUltraGrant,
  referralUltraEndsAt,
} from './duration'
export { DEMO_FRIEND_CODE, DEMO_FRIEND_REFERRER_ID } from './localStore'
export {
  decideAttribution,
  decideReferralReward,
  decideReferralRevoke,
  shouldAttemptReferralReward,
  shouldAttemptReferralRevoke,
} from './rules'
export type {
  AttributeResult,
  EnsureReferralCodeResult,
  ReferralAttribution,
  ReferralAttributionStatus,
  ReferralAuditEntry,
  ReferralAuditResult,
  ReferralDashboard,
  ReferralStats,
  RewardResult,
  RevokeResult,
} from './types'
