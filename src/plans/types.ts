/** Product plan ids — UI labels Free · Flow · Ultra. Never “Premium”. */
export type PlanId = 'free' | 'flow' | 'ultra'

export type PlanBilling =
  | { kind: 'free' }
  | { kind: 'one_time'; amountCents: number; currency: 'eur' }
  | { kind: 'recurring'; amountCents: number; currency: 'eur'; interval: 'month' }

/** Stripe Test catalog refs for later Checkout (PR3). Not charged in PR1. */
export interface PlanStripeRef {
  productId: string
  priceId: string
}

export type FeatureAvailability = 'yes' | 'no' | 'limited' | 'school'

export interface PlanDefinition {
  id: PlanId
  /** Short product name shown in UI. */
  label: string
  /** One-line value proposition. */
  tagline: string
  billing: PlanBilling
  /** Highlight on the pricing cards (Flow is the default upgrade). */
  highlighted?: boolean
  /** Customer-facing bullet points on the pricing card. */
  highlights?: string[]
  stripe?: PlanStripeRef
}

export type FeatureId =
  | 'catalog_lernen_ueben'
  | 'test_groups'
  | 'private_referral'
  | 'school_contact'
  | 'school_admin'
  | 'school_referral'
  | 'ultra_generator'
  | 'ultra_diagnosis'
  | 'ultra_hints'
  | 'ultra_adaptive'

export interface FeatureRow {
  id: FeatureId
  label: string
  description?: string
  availability: Record<PlanId, FeatureAvailability>
}
