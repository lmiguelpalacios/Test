import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  applyEntitlementAction,
  claimWebhookEvent,
  markWebhookEvent,
} from '../../functions/lib/supabaseAdmin'

const admin = {
  supabaseUrl: 'https://example.supabase.co',
  serviceRoleKey: 'service-role-test-key',
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('webhook idempotency — test 10', () => {
  it('treats a processed event_id as duplicate and does not reclaim', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      if (method === 'POST' && url.includes('stripe_webhook_events')) {
        return new Response('duplicate key', { status: 409 })
      }
      if (method === 'GET' && url.includes('stripe_webhook_events')) {
        return new Response(JSON.stringify([{ status: 'processed' }]), {
          status: 200,
        })
      }
      throw new Error(`unexpected ${method} ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    const claim = await claimWebhookEvent({
      admin,
      eventId: 'evt_dup_1',
      eventType: 'checkout.session.completed',
    })
    expect(claim).toBe('duplicate')
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url).includes('user_entitlements') &&
          (init as RequestInit | undefined)?.method === 'POST',
      ),
    ).toBe(false)
  })

  it('reclaims a failed event so Stripe retry can apply once', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      if (method === 'POST' && url.includes('stripe_webhook_events')) {
        return new Response('duplicate key', { status: 409 })
      }
      if (method === 'GET' && url.includes('stripe_webhook_events')) {
        return new Response(JSON.stringify([{ status: 'failed' }]), { status: 200 })
      }
      if (method === 'PATCH' && url.includes('status=eq.failed')) {
        return new Response(JSON.stringify([{ event_id: 'evt_retry' }]), {
          status: 200,
        })
      }
      throw new Error(`unexpected ${method} ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    const claim = await claimWebhookEvent({
      admin,
      eventId: 'evt_retry',
      eventType: 'checkout.session.completed',
    })
    expect(claim).toBe('new')
  })

  it('skips a second grant when source_ref is already active', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes('user_entitlements') && url.includes('select=id')) {
          return new Response(JSON.stringify([{ id: 'grant-1' }]), { status: 200 })
        }
        throw new Error(`unexpected insert ${url}`)
      }),
    )

    const result = await applyEntitlementAction({
      admin,
      userId: 'b73def7d-2479-4e49-b45f-73cc26807dc9',
      action: {
        type: 'grant',
        planId: 'flow',
        sourceRef: 'pi_flow_1',
        endsAt: null,
        metadata: {},
      },
    })
    expect(result).toEqual({ applied: false, detail: 'already_granted' })
  })

  it('marks processed after apply (helper writes status)', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)
    await markWebhookEvent({
      admin,
      eventId: 'evt_ok',
      status: 'processed',
    })
    expect(fetchMock).toHaveBeenCalled()
    const firstCall = fetchMock.mock.calls[0] as unknown as [unknown, RequestInit]
    const body = JSON.parse(String(firstCall[1].body))
    expect(body.status).toBe('processed')
  })
})
