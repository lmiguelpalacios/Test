/** Paid plans that Stripe Checkout can sell (Free is default, no Checkout). */
export type StripeCheckoutPlanId = 'flow' | 'ultra'

export type StripeConfigResponse = {
  available: boolean
  testMode: boolean
  publishableKey: string | null
  plans: {
    flow: { priceId: string }
    ultra: { priceId: string }
  } | null
  reason?: string
}

export type CheckoutSessionRequest = {
  planId: StripeCheckoutPlanId
  successUrl?: string
  cancelUrl?: string
}

export type CheckoutSessionResponse =
  | { ok: true; url: string; sessionId: string }
  | { ok: false; error: string; code?: string }

export type PortalSessionResponse =
  | { ok: true; url: string }
  | { ok: false; error: string; code?: string }
