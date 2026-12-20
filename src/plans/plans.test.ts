import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PLAN_ID,
  FEATURE_MATRIX,
  PLAN_ORDER,
  PLANS,
  STRIPE_TEST_FLOW,
  STRIPE_TEST_ULTRA,
  formatPlanBillingNote,
  formatPlanPrice,
  isPlanId,
  planHasFeature,
} from './index'

describe('plans model', () => {
  it('exposes free, flow, ultra in order', () => {
    expect(PLAN_ORDER).toEqual(['free', 'flow', 'ultra'])
    expect(Object.keys(PLANS).sort()).toEqual(['flow', 'free', 'ultra'])
  })

  it('defaults to free without grants', () => {
    expect(DEFAULT_PLAN_ID).toBe('free')
  })

  it('never labels the middle tier Premium', () => {
    expect(PLANS.flow.label).toBe('Flow')
    expect(PLANS.flow.label.toLowerCase()).not.toContain('premium')
    for (const plan of Object.values(PLANS)) {
      expect(plan.label.toLowerCase()).not.toContain('premium')
      expect(plan.tagline.toLowerCase()).not.toContain('premium')
    }
  })

  it('formats German prices for Flow and Ultra', () => {
    expect(formatPlanPrice(PLANS.free)).toBe('0 €')
    expect(formatPlanPrice(PLANS.flow)).toBe('9,99 €')
    expect(formatPlanPrice(PLANS.ultra)).toBe('9,99 € / Monat')
    expect(formatPlanBillingNote(PLANS.flow)).toBe('Einmalig')
    expect(formatPlanBillingNote(PLANS.ultra)).toBe('Monatlich kündbar')
  })

  it('pins Stripe Test catalog refs for Flow and Ultra', () => {
    expect(PLANS.flow.stripe).toEqual(STRIPE_TEST_FLOW)
    expect(PLANS.ultra.stripe).toEqual(STRIPE_TEST_ULTRA)
    expect(PLANS.free.stripe).toBeUndefined()
    expect(STRIPE_TEST_FLOW.priceId).toBe('price_1UnqgYBOEVsCfpd5awpLMmhY')
    expect(STRIPE_TEST_ULTRA.priceId).toBe('price_1UnqgsBOEVsCfpd5uILO3QGJ')
  })

  it('documents Free catalog limit and Ultra-only coaching features', () => {
    const catalog = FEATURE_MATRIX.find((row) => row.id === 'catalog_lernen_ueben')
    expect(catalog?.availability.free).toBe('limited')
    expect(catalog?.availability.flow).toBe('yes')
    expect(catalog?.description?.toLowerCase()).toContain('eine aufgabe')

    for (const id of [
      'ultra_generator',
      'ultra_diagnosis',
      'ultra_hints',
      'ultra_adaptive',
    ] as const) {
      const row = FEATURE_MATRIX.find((item) => item.id === id)
      expect(row?.availability.free).toBe('no')
      expect(row?.availability.flow).toBe('no')
      expect(row?.availability.ultra).toBe('yes')
      expect(planHasFeature('ultra', id)).toBe(true)
      expect(planHasFeature('flow', id)).toBe(false)
    }
  })

  it('narrows plan ids', () => {
    expect(isPlanId('flow')).toBe(true)
    expect(isPlanId('premium')).toBe(false)
  })

  it('exposes school contact for all plans without LMS seat', () => {
    const contact = FEATURE_MATRIX.find((row) => row.id === 'school_contact')
    expect(contact?.availability).toEqual({
      free: 'yes',
      flow: 'yes',
      ultra: 'yes',
    })
    expect(contact?.description?.toLowerCase()).toContain('kein lms')
    expect(planHasFeature('free', 'school_contact')).toBe(true)

    const admin = FEATURE_MATRIX.find((row) => row.id === 'school_admin')
    expect(admin?.availability.free).toBe('no')
    expect(admin?.availability.flow).toBe('school')

    const referral = FEATURE_MATRIX.find((row) => row.id === 'school_referral')
    expect(referral?.availability).toEqual({
      free: 'yes',
      flow: 'yes',
      ultra: 'yes',
    })
    expect(referral?.description?.toLowerCase()).toContain('100')
    expect(referral?.description?.toLowerCase()).toContain('brutto')
    expect(referral?.description?.toLowerCase()).toContain(
      'keine automatische auszahlung',
    )
    expect(planHasFeature('free', 'school_referral')).toBe(true)
  })
})
