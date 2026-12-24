import { describe, expect, it } from 'vitest'
import {
  handleUltraGrantMail,
  type UltraGrantMailEnv,
} from '../../functions/lib/handleUltraGrantMail'
import { methodNotAllowed, withCors } from '../../functions/lib/http'

async function mailOnRequest(context: {
  request: Request
  env: UltraGrantMailEnv
  fetchImpl?: typeof fetch
}): Promise<Response> {
  if (context.request.method !== 'POST') {
    return withCors(context.request, methodNotAllowed(['POST', 'OPTIONS']))
  }
  return withCors(
    context.request,
    await handleUltraGrantMail(context, { fetchImpl: context.fetchImpl }),
  )
}

const ENV: UltraGrantMailEnv = {
  RESEND_API_KEY: 're_test_key',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_ANON_KEY: 'anon-test-key',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-test-key',
}

const ADMIN_ID = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1'
const USER_ID = 'cccccccc-cccc-cccc-cccc-ccccccccccc1'
const GRANT_ID = '11111111-1111-4111-8111-111111111111'
const GROUP_ID = '22222222-2222-4222-8222-222222222222'
const STARTS = '2026-12-24T10:00:00.000Z'
const ENDS = '2027-03-24T10:00:00.000Z'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function request(options: {
  token?: string | null
  body?: unknown
  env?: UltraGrantMailEnv
}): Request {
  const headers = new Headers({ 'Content-Type': 'application/json' })
  if (options.token) headers.set('Authorization', `Bearer ${options.token}`)
  return new Request('https://fibuflow.cloud/api/ultra-grant-mail', {
    method: 'POST',
    headers,
    body: JSON.stringify(options.body ?? { userId: USER_ID }),
  })
}

type FetchState = {
  claimed: number
  released: number
  completed: number
  resend: number
  lastResend?: Record<string, unknown>
  lastIdempotency?: string | null
  grantActive: boolean
  claimReason?: string
  resendOk: boolean
  admin: boolean
}

function mockFetch(state: FetchState): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const method = (init?.method ?? 'GET').toUpperCase()

    if (url.includes('/auth/v1/user')) {
      const auth = new Headers(init?.headers).get('Authorization')
      if (auth === 'Bearer admin-token') {
        return jsonResponse({ id: ADMIN_ID, email: 'admin@example.test' })
      }
      if (auth === 'Bearer user-token') {
        return jsonResponse({ id: USER_ID, email: 'learner@example.test' })
      }
      return jsonResponse({ error: 'invalid' }, 401)
    }

    if (url.includes('/rest/v1/platform_admins')) {
      return jsonResponse(state.admin ? [{ user_id: ADMIN_ID }] : [])
    }

    if (url.includes('/rest/v1/user_entitlements')) {
      if (!state.grantActive) return jsonResponse([])
      return jsonResponse([
        {
          id: GRANT_ID,
          user_id: USER_ID,
          starts_at: STARTS,
          ends_at: ENDS,
          source: url.includes('test_group') ? 'test_group' : 'admin_grant',
          source_ref: GROUP_ID,
          revoked_at: null,
        },
      ])
    }

    if (url.includes('/rpc/claim_ultra_grant_mail')) {
      state.claimed += 1
      if (state.claimReason) {
        return jsonResponse({ ok: false, reason: state.claimReason })
      }
      if (state.claimed > 1 && !state.claimReason) {
        return jsonResponse({ ok: false, reason: 'already_sent' })
      }
      return jsonResponse({
        ok: true,
        entitlement_id: GRANT_ID,
        user_id: USER_ID,
        grant_starts_at: STARTS,
        ends_at: ENDS,
        email: 'learner@example.test',
        source: 'admin_grant',
      })
    }

    if (url.includes('/rpc/peek_ultra_grant_mail_active')) {
      return jsonResponse({
        ok: state.grantActive,
        active: state.grantActive,
        ends_at: ENDS,
        user_id: USER_ID,
      })
    }

    if (url.includes('/rpc/release_ultra_grant_mail')) {
      state.released += 1
      return jsonResponse({ ok: true, released: true })
    }

    if (url.includes('/rpc/complete_ultra_grant_mail')) {
      state.completed += 1
      return jsonResponse({ ok: true, already_sent: false })
    }

    if (url.includes('https://api.resend.com/emails')) {
      state.resend += 1
      const headers = new Headers(init?.headers)
      state.lastIdempotency = headers.get('Idempotency-Key')
      state.lastResend = JSON.parse(String(init?.body ?? '{}')) as Record<
        string,
        unknown
      >
      if (!state.resendOk) return jsonResponse({ error: 'fail' }, 500)
      return jsonResponse({ id: 'email_1' })
    }

    return jsonResponse({ error: `unexpected ${method} ${url}` }, 500)
  }) as typeof fetch
}

describe('/api/ultra-grant-mail', () => {
  it('rejects missing JWT', async () => {
    const response = await handleUltraGrantMail(
      { request: request({ token: null }), env: ENV },
      { fetchImpl: mockFetch({
        claimed: 0, released: 0, completed: 0, resend: 0,
        grantActive: true, resendOk: true, admin: true,
      }) },
    )
    expect(response.status).toBe(401)
  })

  it('rejects a non-admin caller', async () => {
    const response = await handleUltraGrantMail(
      { request: request({ token: 'user-token' }), env: ENV },
      { fetchImpl: mockFetch({
        claimed: 0, released: 0, completed: 0, resend: 0,
        grantActive: true, resendOk: true, admin: false,
      }) },
    )
    expect(response.status).toBe(403)
  })

  it('fails closed when secrets are missing', async () => {
    const response = await handleUltraGrantMail({
      request: request({ token: 'admin-token' }),
      env: { ...ENV, RESEND_API_KEY: '' },
    })
    expect(response.status).toBe(503)
  })

  it('rejects foreign or invalid ids and extra body fields', async () => {
    const fetchImpl = mockFetch({
      claimed: 0, released: 0, completed: 0, resend: 0,
      grantActive: true, resendOk: true, admin: true,
    })
    const invalid = await handleUltraGrantMail(
      {
        request: request({ token: 'admin-token', body: { userId: 'nope' } }),
        env: ENV,
      },
      { fetchImpl },
    )
    expect(invalid.status).toBe(400)

    const extra = await handleUltraGrantMail(
      {
        request: request({
          token: 'admin-token',
          body: { userId: USER_ID, email: 'leak@example.test' },
        }),
        env: ENV,
      },
      { fetchImpl },
    )
    expect(extra.status).toBe(400)
  })

  it('sends exactly one mail and uses a grant idempotency key', async () => {
    const state: FetchState = {
      claimed: 0, released: 0, completed: 0, resend: 0,
      grantActive: true, resendOk: true, admin: true,
    }
    const fetchImpl = mockFetch(state)
    const first = await handleUltraGrantMail(
      { request: request({ token: 'admin-token' }), env: ENV },
      { fetchImpl },
    )
    expect(first.status).toBe(200)
    expect(state.resend).toBe(1)
    expect(state.lastResend?.to).toEqual(['learner@example.test'])
    expect(state.lastResend?.cc).toBeUndefined()
    expect(state.lastResend?.bcc).toBeUndefined()
    expect(state.lastIdempotency).toBe(
      `ultra-grant-mail:${GRANT_ID}:${STARTS}`,
    )

    const second = await handleUltraGrantMail(
      { request: request({ token: 'admin-token' }), env: ENV },
      { fetchImpl },
    )
    expect(second.status).toBe(200)
    expect(state.resend).toBe(1)
  })

  it('releases the claim when Resend fails and allows retry', async () => {
    const state: FetchState = {
      claimed: 0, released: 0, completed: 0, resend: 0,
      grantActive: true, resendOk: false, admin: true,
    }
    const fetchImpl = mockFetch(state)
    const fail = await handleUltraGrantMail(
      { request: request({ token: 'admin-token' }), env: ENV },
      { fetchImpl },
    )
    expect(fail.status).toBe(502)
    expect(state.released).toBe(1)

    state.resendOk = true
    state.claimed = 0
    const retry = await handleUltraGrantMail(
      { request: request({ token: 'admin-token' }), env: ENV },
      { fetchImpl },
    )
    expect(retry.status).toBe(200)
    expect(state.completed).toBe(1)
  })

  it('does not send when the grant is revoked before send', async () => {
    const state: FetchState = {
      claimed: 0, released: 0, completed: 0, resend: 0,
      grantActive: true, resendOk: true, admin: true,
    }
    const fetchImpl: typeof fetch = (async (input, init) => {
      const url = String(input)
      if (url.includes('/rpc/peek_ultra_grant_mail_active')) {
        return jsonResponse({ ok: false, active: false, reason: 'not_active' })
      }
      return mockFetch(state)(input, init)
    }) as typeof fetch

    const response = await handleUltraGrantMail(
      { request: request({ token: 'admin-token' }), env: ENV },
      { fetchImpl },
    )
    expect(state.resend).toBe(0)
    expect(state.released).toBe(1)
    expect(response.status).toBe(200)
  })

  it('skips legacy grants without sending mail', async () => {
    const state: FetchState = {
      claimed: 0, released: 0, completed: 0, resend: 0,
      grantActive: true, resendOk: true, admin: true,
      claimReason: 'skipped_legacy',
    }
    const response = await handleUltraGrantMail(
      { request: request({ token: 'admin-token' }), env: ENV },
      { fetchImpl: mockFetch(state) },
    )
    const body = (await response.json()) as { skipped: number; sent: number }
    expect(response.status).toBe(200)
    expect(body.sent).toBe(0)
    expect(body.skipped).toBe(1)
    expect(state.resend).toBe(0)
  })

  it('wraps the Pages entry with CORS', async () => {
    const response = await mailOnRequest({
      request: new Request('https://fibuflow.cloud/api/ultra-grant-mail', {
        method: 'GET',
      }),
      env: ENV,
    })
    expect(response.status).toBe(405)
  })
})
