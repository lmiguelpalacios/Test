import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  applyEntitlementAction,
  claimWebhookEvent,
  lookupRevokedStripeGrant,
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

  it('revoke is idempotent when Ultra is already revoked', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        const method = init?.method ?? 'GET'
        if (method === 'PATCH' && url.includes('user_entitlements')) {
          return new Response(null, { status: 204 })
        }
        throw new Error(`unexpected ${method} ${url}`)
      }),
    )

    const result = await applyEntitlementAction({
      admin,
      userId: 'user-1',
      action: {
        type: 'revoke',
        sourceRef: 'sub_ultra_1',
        planId: 'ultra',
        ultraOnly: true,
        reason: 'subscription_canceled_scheduled',
      },
    })
    expect(result.applied).toBe(true)
    expect(result.detail).toContain('revoked_')
  })

  it('revoke ultraOnly does not PATCH Flow rows', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      if (method === 'PATCH' && url.includes('user_entitlements')) {
        expect(url).toContain('plan_id=eq.ultra')
        expect(url).not.toContain('plan_id=eq.flow')
        return new Response(null, { status: 204 })
      }
      throw new Error(`unexpected ${method} ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    await applyEntitlementAction({
      admin,
      userId: 'user-1',
      action: {
        type: 'revoke',
        sourceRef: 'sub_ultra_1',
        planId: 'ultra',
        ultraOnly: true,
        reason: 'subscription_cancel_at_period_end',
      },
    })
    expect(fetchMock).toHaveBeenCalled()
  })

  it('grants new Ultra after a different subscription was revoked', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      if (method === 'GET' && url.includes('select=id')) {
        return new Response(JSON.stringify([]), { status: 200 })
      }
      if (method === 'POST' && url.includes('user_entitlements')) {
        return new Response(null, { status: 201 })
      }
      throw new Error(`unexpected ${method} ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await applyEntitlementAction({
      admin,
      userId: 'b73def7d-2479-4e49-b45f-73cc26807dc9',
      action: {
        type: 'grant',
        planId: 'ultra',
        sourceRef: 'sub_ultra_2',
        endsAt: new Date(1_900_000_000 * 1000).toISOString(),
        metadata: { stripe_event_id: 'evt_new_sub' },
      },
    })
    expect(result).toEqual({ applied: true, detail: 'granted_ultra' })
  })

  it('fails closed when revoked lookup returns a DB error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('upstream error', { status: 502 })),
    )

    const result = await lookupRevokedStripeGrant(
      admin,
      'user-1',
      'sub_ultra_1',
      'ultra',
    )
    expect(result).toEqual({
      ok: false,
      detail: 'revoked_lookup_failed_502',
    })
  })

  it('propagates reactivate lookup failure when allowReactivate is true', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      if (method === 'PATCH' && url.includes('revoked_at=is.null')) {
        return new Response(null, { status: 204 })
      }
      if (method === 'GET' && url.includes('revoked_at=is.null') && url.includes('select=id')) {
        return new Response(JSON.stringify([]), { status: 200 })
      }
      if (method === 'GET' && url.includes('revoked_at=not.is.null')) {
        return new Response('db down', { status: 502 })
      }
      throw new Error(`unexpected ${method} ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await applyEntitlementAction({
      admin,
      userId: 'user-1',
      action: {
        type: 'renew',
        planId: 'ultra',
        sourceRef: 'sub_ultra_1',
        endsAt: new Date().toISOString(),
        metadata: {},
        allowReactivate: true,
        insertIfMissing: false,
      },
    })
    expect(result).toEqual({
      applied: false,
      detail: 'reactivate_lookup_failed_502',
    })
  })

  it('propagates revoked lookup failure from applyEntitlementAction grant', async () => {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      if (method === 'GET' && url.includes('revoked_at=is.null')) {
        return new Response(JSON.stringify([]), { status: 200 })
      }
      if (method === 'GET' && url.includes('revoked_at=not.is.null')) {
        return new Response('db down', { status: 503 })
      }
      throw new Error(`unexpected ${method} ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await applyEntitlementAction({
      admin,
      userId: 'user-1',
      action: {
        type: 'grant',
        planId: 'ultra',
        sourceRef: 'sub_ultra_1',
        endsAt: null,
        metadata: {},
      },
    })
    expect(result).toEqual({
      applied: false,
      detail: 'revoked_lookup_failed_503',
    })
  })

  it('blocks Ultra grant when source_ref was previously revoked (late created)', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      if (method === 'GET' && url.includes('revoked_at=is.null')) {
        return new Response(JSON.stringify([]), { status: 200 })
      }
      if (method === 'GET' && url.includes('revoked_at=not.is.null')) {
        return new Response(JSON.stringify([{ id: 'revoked-1' }]), { status: 200 })
      }
      if (method === 'POST' && url.includes('user_entitlements')) {
        throw new Error('must not insert grant after prior revoke')
      }
      throw new Error(`unexpected ${method} ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await applyEntitlementAction({
      admin,
      userId: 'user-1',
      action: {
        type: 'grant',
        planId: 'ultra',
        sourceRef: 'sub_ultra_old',
        endsAt: new Date(1_800_000_000 * 1000).toISOString(),
        metadata: {},
      },
    })
    expect(result).toEqual({ applied: false, detail: 'grant_blocked_prior_revoke' })
  })

  it('reactivates Ultra when renew is allowed and live-verified path set allowReactivate', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      if (method === 'PATCH' && url.includes('revoked_at=is.null')) {
        return new Response(null, { status: 204 })
      }
      if (method === 'GET' && url.includes('revoked_at=is.null')) {
        return new Response(JSON.stringify([]), { status: 200 })
      }
      if (method === 'GET' && url.includes('revoked_at=not.is.null')) {
        return new Response(JSON.stringify([{ id: 'revoked-1' }]), { status: 200 })
      }
      if (method === 'PATCH' && url.includes('revoked_at=not.is.null')) {
        return new Response(null, { status: 204 })
      }
      throw new Error(`unexpected ${method} ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await applyEntitlementAction({
      admin,
      userId: 'user-1',
      action: {
        type: 'renew',
        planId: 'ultra',
        sourceRef: 'sub_ultra_1',
        endsAt: new Date(1_900_000_000 * 1000).toISOString(),
        metadata: {},
        allowReactivate: true,
      },
    })
    expect(result).toEqual({ applied: true, detail: 'reactivated_ultra' })
  })

  it('does not reactivate without allowReactivate (stale renew after resubscribe)', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      if (method === 'PATCH' && url.includes('revoked_at=is.null')) {
        return new Response(null, { status: 204 })
      }
      if (method === 'GET' && url.includes('revoked_at=is.null')) {
        return new Response(JSON.stringify([]), { status: 200 })
      }
      if (method === 'GET' && url.includes('revoked_at=not.is.null')) {
        return new Response(JSON.stringify([{ id: 'revoked-old' }]), { status: 200 })
      }
      if (method === 'PATCH' && url.includes('revoked_at=not.is.null')) {
        throw new Error('must not reactivate without live verification')
      }
      throw new Error(`unexpected ${method} ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await applyEntitlementAction({
      admin,
      userId: 'user-1',
      action: {
        type: 'renew',
        planId: 'ultra',
        sourceRef: 'sub_ultra_old',
        endsAt: new Date(1_800_000_000 * 1000).toISOString(),
        metadata: {},
        insertIfMissing: false,
      },
    })
    expect(result).toEqual({ applied: false, detail: 'renew_no_active_grant' })
  })

  it('late revoke on old sub does not PATCH new sub (source_ref scoped)', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      if (method === 'PATCH' && url.includes('user_entitlements')) {
        expect(url).toContain('source_ref=eq.sub_ultra_old')
        expect(url).not.toContain('sub_ultra_new')
        return new Response(null, { status: 204 })
      }
      throw new Error(`unexpected ${method} ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    await applyEntitlementAction({
      admin,
      userId: 'user-1',
      action: {
        type: 'revoke',
        sourceRef: 'sub_ultra_old',
        planId: 'ultra',
        ultraOnly: true,
        reason: 'subscription_deleted',
      },
    })
    expect(fetchMock).toHaveBeenCalled()
  })

  it('does not insert Ultra on renew when prior grant was revoked (late stale event)', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      if (method === 'PATCH' && url.includes('revoked_at=is.null')) {
        return new Response(null, { status: 204 })
      }
      if (method === 'GET' && url.includes('select=id')) {
        return new Response(JSON.stringify([]), { status: 200 })
      }
      if (method === 'POST' && url.includes('user_entitlements')) {
        throw new Error('must not insert on stale renew')
      }
      throw new Error(`unexpected ${method} ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await applyEntitlementAction({
      admin,
      userId: 'user-1',
      action: {
        type: 'renew',
        planId: 'ultra',
        sourceRef: 'sub_ultra_old',
        endsAt: new Date(1_800_000_000 * 1000).toISOString(),
        metadata: {},
        insertIfMissing: false,
      },
    })
    expect(result).toEqual({ applied: false, detail: 'renew_no_active_grant' })
  })

  it('blocks subscription.created renew insert when prior revoke exists', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      if (method === 'PATCH' && url.includes('revoked_at=is.null')) {
        return new Response(null, { status: 204 })
      }
      if (method === 'GET' && url.includes('revoked_at=is.null') && url.includes('select=id')) {
        return new Response(JSON.stringify([]), { status: 200 })
      }
      if (method === 'GET' && url.includes('revoked_at=not.is.null')) {
        return new Response(JSON.stringify([{ id: 'r1' }]), { status: 200 })
      }
      if (method === 'POST') {
        throw new Error('must not insert after revoke')
      }
      throw new Error(`unexpected ${method} ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await applyEntitlementAction({
      admin,
      userId: 'user-1',
      action: {
        type: 'renew',
        planId: 'ultra',
        sourceRef: 'sub_ultra_old',
        endsAt: new Date(1_800_000_000 * 1000).toISOString(),
        metadata: {},
        insertIfMissing: true,
      },
    })
    expect(result).toEqual({ applied: false, detail: 'grant_blocked_prior_revoke' })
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
