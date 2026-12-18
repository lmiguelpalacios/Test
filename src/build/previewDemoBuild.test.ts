import { describe, expect, it } from 'vitest'
import {
  isPreviewDemoBuild,
  isPreviewOnlineBranch,
  PAGES_PRODUCTION_BRANCH,
  PREVIEW_ONLINE_BRANCHES,
} from './previewDemoBuild'

describe('previewDemoBuild', () => {
  it('allowlists only the Stripe Checkout Preview branch', () => {
    expect(PREVIEW_ONLINE_BRANCHES).toEqual(['cursor/stripe-checkout-573c'])
    expect(isPreviewOnlineBranch('cursor/stripe-checkout-573c')).toBe(true)
    expect(isPreviewOnlineBranch('cursor/entitlements-3e9c')).toBe(false)
    expect(isPreviewOnlineBranch(PAGES_PRODUCTION_BRANCH)).toBe(false)
  })

  it('keeps local build:preview as Demo', () => {
    expect(
      isPreviewDemoBuild({
        NORDLICHT_PREVIEW_BUILD: '1',
        CF_PAGES: '1',
        CF_PAGES_BRANCH: 'cursor/stripe-checkout-573c',
      }),
    ).toBe(true)
  })

  it('does not strip Production main', () => {
    expect(
      isPreviewDemoBuild({
        CF_PAGES: '1',
        CF_PAGES_BRANCH: 'main',
      }),
    ).toBe(false)
  })

  it('strips other Preview branches (Demo)', () => {
    expect(
      isPreviewDemoBuild({
        CF_PAGES: '1',
        CF_PAGES_BRANCH: 'cursor/entitlements-3e9c',
      }),
    ).toBe(true)
    expect(
      isPreviewDemoBuild({
        CF_PAGES: '1',
        CF_PAGES_BRANCH: 'cursor/plans-free-flow-ultra-3c24',
      }),
    ).toBe(true)
  })

  it('does not strip the Stripe Checkout Preview branch (Online exception)', () => {
    expect(
      isPreviewDemoBuild({
        CF_PAGES: '1',
        CF_PAGES_BRANCH: 'cursor/stripe-checkout-573c',
      }),
    ).toBe(false)
  })

  it('defaults to non-demo outside CF Pages', () => {
    expect(isPreviewDemoBuild({})).toBe(false)
  })
})
