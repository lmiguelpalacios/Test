import { describe, expect, it } from 'vitest'
import { DEFAULT_STRIPE_PRICE_FLOW, DEFAULT_STRIPE_PRICE_ULTRA } from './prices'
import { mapStripeEventToEntitlementAction } from './entitlementMap'

const prices = {
  flow: DEFAULT_STRIPE_PRICE_FLOW,
  ultra: DEFAULT_STRIPE_PRICE_ULTRA,
}

describe('mapStripeEventToEntitlementAction', () => {
  it('grants Flow lifetime on checkout.session.completed (payment)', () => {
    const action = mapStripeEventToEntitlementAction(
      {
        id: 'evt_1',
        type: 'checkout.session.completed',
        data: {
          object: {
            id: 'cs_test_1',
            mode: 'payment',
            payment_intent: 'pi_flow_1',
            metadata: { plan_id: 'flow', supabase_user_id: 'user-1' },
          },
        },
      },
      prices,
    )
    expect(action).toEqual({
      type: 'grant',
      planId: 'flow',
      sourceRef: 'pi_flow_1',
      endsAt: null,
      metadata: expect.objectContaining({
        checkout_session_id: 'cs_test_1',
        payment_intent: 'pi_flow_1',
      }),
    })
  })

  it('grants Ultra on subscription checkout', () => {
    const action = mapStripeEventToEntitlementAction(
      {
        id: 'evt_2',
        type: 'checkout.session.completed',
        data: {
          object: {
            id: 'cs_test_2',
            mode: 'subscription',
            subscription: 'sub_ultra_1',
            metadata: { plan_id: 'ultra' },
          },
        },
      },
      prices,
    )
    expect(action.type).toBe('grant')
    if (action.type === 'grant') {
      expect(action.planId).toBe('ultra')
      expect(action.sourceRef).toBe('sub_ultra_1')
    }
  })

  it('revokes Ultra immediately on subscription.deleted (Flow untouched)', () => {
    const action = mapStripeEventToEntitlementAction(
      {
        id: 'evt_3',
        type: 'customer.subscription.deleted',
        data: { object: { id: 'sub_ultra_1' } },
      },
      prices,
    )
    expect(action).toEqual({
      type: 'revoke',
      sourceRef: 'sub_ultra_1',
      planId: 'ultra',
      ultraOnly: true,
      reason: 'subscription_deleted',
    })
  })

  it('revokes Ultra on invoice.payment_failed', () => {
    const action = mapStripeEventToEntitlementAction(
      {
        id: 'evt_4',
        type: 'invoice.payment_failed',
        data: { object: { subscription: 'sub_ultra_1' } },
      },
      prices,
    )
    expect(action.type).toBe('revoke')
    if (action.type === 'revoke') {
      expect(action.ultraOnly).toBe(true)
      expect(action.reason).toBe('invoice_payment_failed')
    }
  })

  it('revokes on charge.refunded via payment_intent', () => {
    const action = mapStripeEventToEntitlementAction(
      {
        id: 'evt_5',
        type: 'charge.refunded',
        data: { object: { id: 'ch_1', payment_intent: 'pi_flow_1' } },
      },
      prices,
    )
    expect(action).toEqual({
      type: 'revoke',
      sourceRef: 'pi_flow_1',
      reason: 'charge_refunded',
    })
  })

  it('renews Ultra period end on subscription.updated', () => {
    const action = mapStripeEventToEntitlementAction(
      {
        id: 'evt_6',
        type: 'customer.subscription.updated',
        data: {
          object: {
            id: 'sub_ultra_1',
            status: 'active',
            current_period_end: 1_800_000_000,
            metadata: { plan_id: 'ultra' },
            items: { data: [{ price: { id: prices.ultra } }] },
          },
        },
      },
      prices,
    )
    expect(action.type).toBe('renew')
    if (action.type === 'renew') {
      expect(action.endsAt).toBe(new Date(1_800_000_000 * 1000).toISOString())
    }
  })

  it('ignores expired checkout without granting', () => {
    const action = mapStripeEventToEntitlementAction(
      {
        id: 'evt_7',
        type: 'checkout.session.expired',
        data: { object: { id: 'cs_expired' } },
      },
      prices,
    )
    expect(action.type).toBe('ignore')
  })
})
