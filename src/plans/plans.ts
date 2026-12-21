import type { PlanDefinition, PlanId } from './types'

/** Stripe Test product/price IDs (see docs/fibuflow-stripe-test-products.md). */
export const STRIPE_TEST_FLOW = {
  productId: 'prod_VpVhmFvWwR73zj',
  priceId: 'price_1UnqgYBOEVsCfpd5awpLMmhY',
} as const

export const STRIPE_TEST_ULTRA = {
  productId: 'prod_VpVi86kGf9QdzT',
  priceId: 'price_1UnqgsBOEVsCfpd5uILO3QGJ',
} as const

export const PLAN_ORDER: PlanId[] = ['free', 'flow', 'ultra']

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: {
    id: 'free',
    label: 'Free',
    tagline: 'Einstieg in Lernen und Üben — eine Aufgabe pro Themenkategorie.',
    billing: { kind: 'free' },
    highlights: [
      'Lernen und Üben starten',
      'Eine Aufgabe pro Themenkategorie',
      'Schul-Kontaktformular',
      'Privates Empfehlungsprogramm',
    ],
  },
  flow: {
    id: 'flow',
    label: 'Flow',
    tagline: 'Voller Katalog und Schul-Sitz — einmalig.',
    billing: { kind: 'one_time', amountCents: 999, currency: 'eur' },
    highlighted: true,
    highlights: [
      'Voller Lern- und Übungskatalog',
      'Schul-Sitz für Klassen',
      'Einmaliger Kauf, dauerhaft nutzbar',
      'Alle Free-Leistungen inklusive',
    ],
    stripe: { ...STRIPE_TEST_FLOW },
  },
  ultra: {
    id: 'ultra',
    label: 'Ultra',
    tagline: 'Generator, Diagnose, Hinweise und adaptives Weiterlernen — monatlich.',
    billing: {
      kind: 'recurring',
      amountCents: 999,
      currency: 'eur',
      interval: 'month',
    },
    highlights: [
      'Aufgaben-Generator',
      'Fehlerdiagnose',
      'Coaching-Hinweise',
      'Unbegrenzte Aufgaben',
    ],
    stripe: { ...STRIPE_TEST_ULTRA },
  },
}

/** Fallback when no active entitlement grant exists. */
export const DEFAULT_PLAN_ID: PlanId = 'free'

export function getPlan(id: PlanId): PlanDefinition {
  return PLANS[id]
}

export function isPlanId(value: string): value is PlanId {
  return value === 'free' || value === 'flow' || value === 'ultra'
}

export function formatPlanPrice(plan: PlanDefinition): string {
  const { billing } = plan
  if (billing.kind === 'free') return '0 €'
  const euros = (billing.amountCents / 100).toLocaleString('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  if (billing.kind === 'one_time') return `${euros} €`
  return `${euros} € / Monat`
}

export function formatPlanBillingNote(plan: PlanDefinition): string {
  const { billing } = plan
  if (billing.kind === 'free') return 'Kostenlos'
  if (billing.kind === 'one_time') return 'Einmalig'
  return 'Monatlich kündbar'
}
