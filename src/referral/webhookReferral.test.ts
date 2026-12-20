import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleStripeWebhook } from '../../functions/lib/handleStripeWebhook'

const USER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
const WEBHOOK_SECRET = 'whsec_test_referral'
const ADMIN_URL = 'https://example.supabase.co'

const env = {
  STRIPE_SECRET_KEY: 'sk_test_referral',
  STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
  SUPABASE_URL: ADMIN_URL,
  SUPABASE_ANON_KEY: 'anon-test-key',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-test-key',
}

async function sign(payload: string, timestamp: number): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(WEBHOOK_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`${timestamp}.${payload}`),
  )
  const hex = [...new Uint8Array(signature)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
  return `t=${timestamp},v1=${hex}`
}

async function postWebhook(event: Record<string, unknown>): Promise<Response> {
  const payload = JSON.stringify(event)
  const timestamp = Math.floor(Date.now() / 1000)
  return handleStripeWebhook({
    request: new Request('https://example.test/api/stripe/webhook', {
      method: 'POST',
      headers: { 'Stripe-Signature': await sign(payload, timestamp) },
      body: payload,
    }),
    env,
  })
}

function flowCheckoutEvent(eventId: string): Record<string, unknown> {
  return {
    id: eventId,
    type: 'checkout.session.completed',
    data: {
      object: {
        id: 'cs_flow_1',
        mode: 'payment',
        payment_status: 'paid',
        payment_intent: 'pi_flow_1',
        metadata: { plan_id: 'flow', supabase_user_id: USER_ID },
      },
    },
  }
}

function flowRefundEvent(eventId: string): Record<string, unknown> {
  return {
    id: eventId,
    type: 'charge.refunded',
    data: {
      object: {
        id: 'ch_flow_1',
        payment_intent: 'pi_flow_1',
        refunded: true,
        amount: 999,
        amount_refunded: 999,
        metadata: { supabase_user_id: USER_ID },
      },
    },
  }
}

/** Ultra initial Charge.refunded: pi_ + invoice, no object.subscription. */
function ultraSubscriptionChargeRefundEvent(
  eventId: string,
): Record<string, unknown> {
  return {
    id: eventId,
    type: 'charge.refunded',
    data: {
      object: {
        id: 'ch_ultra_1',
        payment_intent: 'pi_ultra_initial',
        invoice: 'in_ultra_1',
        refunded: true,
        amount: 1999,
        amount_refunded: 1999,
        metadata: { supabase_user_id: USER_ID },
      },
    },
  }
}

type FetchState = {
  grantExists: boolean
  webhookStatus: 'new' | 'failed' | 'processed' | 'processing'
  referralMode: 'ok' | 'fail' | 'invoice_fail'
  marks: string[]
  rewardCalls: number
  revokeCalls: number
  grantInserts: number
  successfulRewards: number
  invoiceLookups: string[]
  lastRevokeArgs: Record<string, unknown> | null
}

function installFetch(state: FetchState): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = (init?.method ?? 'GET').toUpperCase()

      if (method === 'GET' && url.includes('api.stripe.com/v1/invoices/')) {
        const invoiceId = url.split('/invoices/')[1]?.split('?')[0] ?? ''
        state.invoiceLookups.push(decodeURIComponent(invoiceId))
        if (state.referralMode === 'invoice_fail') {
          return new Response('{"error":{"message":"no"}}', { status: 500 })
        }
        return new Response(
          JSON.stringify({
            id: invoiceId,
            subscription: 'sub_ultra_qualifying',
            payment_intent: 'pi_ultra_initial',
          }),
          { status: 200 },
        )
      }

      if (method === 'POST' && url.includes('/stripe_webhook_events')) {
        if (state.webhookStatus === 'new') {
          state.webhookStatus = 'processing'
          return new Response(null, { status: 201 })
        }
        return new Response('duplicate key', { status: 409 })
      }
      if (method === 'GET' && url.includes('stripe_webhook_events')) {
        return new Response(JSON.stringify([{ status: state.webhookStatus }]), {
          status: 200,
        })
      }
      if (
        method === 'PATCH' &&
        url.includes('stripe_webhook_events') &&
        url.includes('status=eq.failed')
      ) {
        state.webhookStatus = 'processing'
        return new Response(JSON.stringify([{ event_id: 'evt' }]), {
          status: 200,
        })
      }
      if (method === 'PATCH' && url.includes('stripe_webhook_events')) {
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          status?: string
        }
        if (body.status) {
          state.marks.push(body.status)
          state.webhookStatus = body.status as FetchState['webhookStatus']
        }
        return new Response(null, { status: 204 })
      }

      if (method === 'GET' && url.includes('user_entitlements')) {
        if (url.includes('revoked_at=not.is.null')) {
          return new Response(JSON.stringify([]), { status: 200 })
        }
        return new Response(
          JSON.stringify(state.grantExists ? [{ id: 'ent_1' }] : []),
          { status: 200 },
        )
      }
      if (method === 'POST' && url.includes('user_entitlements')) {
        state.grantInserts += 1
        state.grantExists = true
        return new Response(null, { status: 201 })
      }
      if (method === 'PATCH' && url.includes('user_entitlements')) {
        return new Response(null, { status: 204 })
      }

      if (url.includes('/rpc/try_complete_referral_reward')) {
        state.rewardCalls += 1
        if (state.referralMode === 'fail') {
          return new Response('missing function', { status: 404 })
        }
        state.successfulRewards += 1
        return new Response(
          JSON.stringify(
            state.successfulRewards > 1
              ? { ok: false, reason: 'already_rewarded' }
              : { ok: true, reason: 'reward_granted' },
          ),
          { status: 200 },
        )
      }
      if (url.includes('/rpc/revoke_referral_reward_for_purchase')) {
        state.revokeCalls += 1
        state.lastRevokeArgs = JSON.parse(String(init?.body ?? '{}')) as Record<
          string,
          unknown
        >
        if (state.referralMode === 'fail') {
          return new Response('missing function', { status: 404 })
        }
        return new Response(
          JSON.stringify({ ok: true, reason: 'reward_revoked' }),
          { status: 200 },
        )
      }

      throw new Error(`unexpected ${method} ${url}`)
    }),
  )
}

function freshState(
  referralMode: FetchState['referralMode'] = 'ok',
): FetchState {
  return {
    grantExists: false,
    webhookStatus: 'new',
    referralMode,
    marks: [],
    rewardCalls: 0,
    revokeCalls: 0,
    grantInserts: 0,
    successfulRewards: 0,
    invoiceLookups: [],
    lastRevokeArgs: null,
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('stripe webhook referral RPC handling', () => {
  it('marks failed and returns 503 when the referral reward RPC is missing', async () => {
    const state = freshState('fail')
    installFetch(state)

    const response = await postWebhook(flowCheckoutEvent('evt_reward_fail'))
    const body = (await response.json()) as {
      error?: string
      received?: boolean
    }

    expect(response.status).toBe(503)
    expect(body.received).toBe(false)
    expect(body.error).toBe('referral_rpc_failed')
    expect(state.marks).toEqual(['failed'])
    expect(state.marks.includes('processed')).toBe(false)
    expect(state.rewardCalls).toBe(1)
    expect(state.grantInserts).toBe(1)
  })

  it('retries referral reward after grant already exists and grants exactly once', async () => {
    const state = freshState('fail')
    installFetch(state)

    const first = await postWebhook(flowCheckoutEvent('evt_reward_retry'))
    expect(first.status).toBe(503)
    expect(state.grantInserts).toBe(1)
    expect(state.rewardCalls).toBe(1)
    expect(state.webhookStatus).toBe('failed')

    state.referralMode = 'ok'
    const second = await postWebhook(flowCheckoutEvent('evt_reward_retry'))
    const body = (await second.json()) as {
      received?: boolean
      applied?: boolean
      referral?: { ok: boolean; detail: string }
    }

    expect(second.status).toBe(200)
    expect(body.received).toBe(true)
    expect(body.applied).toBe(false)
    expect(body.referral).toEqual({ ok: true, detail: 'reward_granted' })
    expect(state.grantInserts).toBe(1)
    expect(state.rewardCalls).toBe(2)
    expect(state.marks).toEqual(['failed', 'processed'])
  })

  it('still calls referral revoke after cancel when entitlement apply is a no-op', async () => {
    const state = freshState('ok')
    installFetch(state)

    const response = await postWebhook(flowRefundEvent('evt_refund_after_cancel'))
    const body = (await response.json()) as {
      received?: boolean
      action?: string
      referral?: { ok: boolean; detail: string }
    }

    expect(response.status).toBe(200)
    expect(body.received).toBe(true)
    expect(body.action).toBe('revoke')
    expect(state.revokeCalls).toBe(1)
    expect(body.referral).toEqual({ ok: true, detail: 'reward_revoked' })
    expect(state.marks).toEqual(['processed'])
  })

  it('marks failed and returns 503 when referral revoke RPC fails technically', async () => {
    const state = freshState('fail')
    installFetch(state)

    const response = await postWebhook(flowRefundEvent('evt_revoke_fail'))
    expect(response.status).toBe(503)
    expect(state.revokeCalls).toBe(1)
    expect(state.marks).toEqual(['failed'])
  })

  it('revokes referral reward for Ultra initial charge refund via invoice→subscription', async () => {
    const state = freshState('ok')
    installFetch(state)

    const response = await postWebhook(
      ultraSubscriptionChargeRefundEvent('evt_ultra_refund_pi_invoice'),
    )
    const body = (await response.json()) as {
      received?: boolean
      action?: string
      referral?: { ok: boolean; detail: string }
      error?: string
    }

    expect(response.status).toBe(200)
    expect(body.received).toBe(true)
    expect(body.action).toBe('revoke')
    expect(state.invoiceLookups).toEqual(['in_ultra_1'])
    expect(state.revokeCalls).toBe(1)
    expect(state.lastRevokeArgs).toEqual({
      p_source_ref: 'sub_ultra_qualifying',
      p_payment_intent_id: 'pi_ultra_initial',
    })
    expect(body.referral).toEqual({ ok: true, detail: 'reward_revoked' })
    expect(state.marks).toEqual(['processed'])
  })

  it('marks failed and returns 503 when Ultra refund invoice lookup fails', async () => {
    const state = freshState('invoice_fail')
    installFetch(state)

    const response = await postWebhook(
      ultraSubscriptionChargeRefundEvent('evt_ultra_refund_invoice_fail'),
    )
    const body = (await response.json()) as {
      received?: boolean
      error?: string
    }

    expect(response.status).toBe(503)
    expect(body.received).toBe(false)
    expect(body.error).toBe('referral_invoice_lookup_failed')
    expect(state.invoiceLookups).toEqual(['in_ultra_1'])
    expect(state.revokeCalls).toBe(0)
    expect(state.marks).toEqual(['failed'])
  })
})
