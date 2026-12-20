import { describe, expect, it } from 'vitest'
import { refineUltraActionWithLiveSubscription } from './refineEntitlementAction'

describe('refineUltraActionWithLiveSubscription', () => {
  it('turns stale grant into revoke when live subscription has canceled_at', () => {
    const action = refineUltraActionWithLiveSubscription(
      {
        type: 'grant',
        planId: 'ultra',
        sourceRef: 'sub_old',
        endsAt: null,
        metadata: {},
      },
      {
        id: 'sub_old',
        status: 'active',
        cancel_at_period_end: false,
        canceled_at: 1_797_780_007,
      },
    )
    expect(action).toEqual({
      type: 'revoke',
      sourceRef: 'sub_old',
      planId: 'ultra',
      ultraOnly: true,
      reason: 'subscription_canceled_scheduled',
    })
  })

  it('leaves renew when live subscription is active without cancellation', () => {
    const renew = {
      type: 'renew' as const,
      planId: 'ultra' as const,
      sourceRef: 'sub_new',
      endsAt: new Date(1_900_000_000 * 1000).toISOString(),
      metadata: {},
    }
    expect(
      refineUltraActionWithLiveSubscription(renew, {
        id: 'sub_new',
        status: 'active',
        canceled_at: null,
        cancel_at_period_end: false,
      }),
    ).toEqual(renew)
  })

  it('ignores stale cancel revoke when live subscription was uncanceled', () => {
    expect(
      refineUltraActionWithLiveSubscription(
        {
          type: 'revoke',
          sourceRef: 'sub_1',
          planId: 'ultra',
          ultraOnly: true,
          reason: 'subscription_canceled_scheduled',
        },
        {
          id: 'sub_1',
          status: 'active',
          canceled_at: null,
          cancel_at_period_end: false,
        },
        { stripeEventType: 'customer.subscription.updated' },
      ),
    ).toEqual({ type: 'ignore', reason: 'stale_ultra_revoke_uncanceled' })
  })

  it('keeps subscription.deleted revoke even when live status is still active', () => {
    const revoke = {
      type: 'revoke' as const,
      sourceRef: 'sub_1',
      planId: 'ultra' as const,
      ultraOnly: true,
      reason: 'subscription_deleted',
    }
    expect(
      refineUltraActionWithLiveSubscription(
        revoke,
        {
          id: 'sub_1',
          status: 'active',
          canceled_at: null,
          cancel_at_period_end: false,
        },
        { stripeEventType: 'customer.subscription.deleted' },
      ),
    ).toEqual(revoke)
  })

  it('returns mismatch when live subscription id differs from action source_ref', () => {
    expect(
      refineUltraActionWithLiveSubscription(
        {
          type: 'renew',
          planId: 'ultra',
          sourceRef: 'sub_requested',
          endsAt: new Date().toISOString(),
          metadata: {},
        },
        { id: 'sub_other', status: 'active' },
      ),
    ).toEqual({ type: 'ignore', reason: 'live_subscription_id_mismatch' })
  })

  it('rejects revoke when live subscription id differs from source_ref', () => {
    expect(
      refineUltraActionWithLiveSubscription(
        {
          type: 'revoke',
          sourceRef: 'sub_old',
          planId: 'ultra',
          ultraOnly: true,
          reason: 'subscription_deleted',
        },
        {
          id: 'sub_new',
          status: 'active',
        },
      ),
    ).toEqual({ type: 'ignore', reason: 'live_subscription_id_mismatch' })
  })
})