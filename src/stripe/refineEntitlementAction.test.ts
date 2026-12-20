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

  it('does not alter revoke scoped to a different subscription id', () => {
    const revoke = {
      type: 'revoke' as const,
      sourceRef: 'sub_old',
      planId: 'ultra' as const,
      ultraOnly: true,
      reason: 'subscription_deleted',
    }
    expect(
      refineUltraActionWithLiveSubscription(revoke, {
        id: 'sub_new',
        status: 'active',
      }),
    ).toEqual(revoke)
  })
})