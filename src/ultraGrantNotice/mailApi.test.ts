import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  handleUltraGrantMail,
  ULTRA_GRANT_MAIL_BATCH_SIZE,
  ULTRA_GRANT_MAIL_SUBREQUEST_BUDGET,
  type UltraGrantMailEnv,
} from '../../functions/lib/handleUltraGrantMail'
import { methodNotAllowed, withCors } from '../../functions/lib/http'
import { sendUltraGrantMail } from './api'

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

function jsonResponse(body: unknown, status = 200, headers?: HeadersInit): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

function request(options: {
  token?: string | null
  body?: unknown
}): Request {
  const headers = new Headers({ 'Content-Type': 'application/json' })
  if (options.token) headers.set('Authorization', `Bearer ${options.token}`)
  return new Request('https://fibuflow.cloud/api/ultra-grant-mail', {
    method: 'POST',
    headers,
    body: JSON.stringify(options.body ?? { userId: USER_ID }),
  })
}

type GrantMailStatus =
  | 'pending'
  | 'claimed'
  | 'sending'
  | 'sent'
  | 'failed'
  | 'skipped_legacy'

type MockGrant = {
  id: string
  startsAt: string
  endsAt: string
  email: string
  active: boolean
  status: GrantMailStatus
}

type FetchState = {
  grants: MockGrant[]
  resend: number
  resendKeys: string[]
  lastResend?: Record<string, unknown>
  lastIdempotency?: string | null
  claimReason?: string
  resendStatuses: number[]
  admin: boolean
  subrequests: number
  maxSubrequests: number
  sleeps: number[]
  listCalls: number
  failClosingList: boolean
}

function grantId(index: number): string {
  return `11111111-1111-4111-8111-${String(index).padStart(12, '0')}`
}

function baseState(overrides: Partial<FetchState> = {}): FetchState {
  return {
    grants: [
      {
        id: GRANT_ID,
        startsAt: STARTS,
        endsAt: ENDS,
        email: 'learner@example.test',
        active: true,
        status: 'pending',
      },
    ],
    resend: 0,
    resendKeys: [],
    resendStatuses: [],
    admin: true,
    subrequests: 0,
    maxSubrequests: 0,
    sleeps: [],
    listCalls: 0,
    failClosingList: false,
    ...overrides,
  }
}

function openGrants(state: FetchState): MockGrant[] {
  return state.grants.filter(
    (grant) =>
      grant.active &&
      grant.status !== 'sent' &&
      grant.status !== 'skipped_legacy' &&
      grant.status !== 'claimed' &&
      grant.status !== 'sending',
  )
}

function mockFetch(state: FetchState): typeof fetch {
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    state.subrequests += 1
    state.maxSubrequests = Math.max(state.maxSubrequests, state.subrequests)
    const url = String(input)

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

    if (url.includes('/rpc/list_open_ultra_grant_mails')) {
      state.listCalls += 1
      if (state.failClosingList && state.listCalls > 1) {
        return jsonResponse({ error: 'unavailable' }, 500)
      }
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        p_exclude?: string[]
      }
      const exclude = new Set(body.p_exclude ?? [])
      const open = openGrants(state)
        .filter((grant) => !exclude.has(grant.id))
        .sort((a, b) => {
          const aTried = a.status === 'failed' ? 1 : 0
          const bTried = b.status === 'failed' ? 1 : 0
          if (aTried !== bTried) return aTried - bTried
          return a.id.localeCompare(b.id)
        })
      const inFlight = state.grants.filter(
        (grant) =>
          grant.active &&
          (grant.status === 'claimed' || grant.status === 'sending'),
      ).length
      return jsonResponse({
        ok: true,
        ids: open.slice(0, ULTRA_GRANT_MAIL_BATCH_SIZE).map((grant) => grant.id),
        remaining: open.length,
        untried: open.filter((grant) => grant.status !== 'failed').length,
        in_flight: inFlight,
      })
    }

    if (url.includes('/rpc/claim_ultra_grant_mail')) {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        p_entitlement_id?: string
      }
      const grant = state.grants.find((item) => item.id === body.p_entitlement_id)
      if (state.claimReason) {
        return jsonResponse({ ok: false, reason: state.claimReason })
      }
      if (!grant || !grant.active) {
        return jsonResponse({ ok: false, reason: 'not_active' })
      }
      if (grant.status === 'sent') {
        return jsonResponse({ ok: false, reason: 'already_sent' })
      }
      if (grant.status === 'skipped_legacy') {
        return jsonResponse({ ok: false, reason: 'skipped_legacy' })
      }
      if (grant.status === 'claimed' || grant.status === 'sending') {
        return jsonResponse({ ok: false, reason: 'in_flight' })
      }
      grant.status = 'claimed'
      return jsonResponse({
        ok: true,
        entitlement_id: grant.id,
        user_id: USER_ID,
        grant_starts_at: grant.startsAt,
        ends_at: grant.endsAt,
        email: grant.email,
        source: 'admin_grant',
      })
    }

    if (url.includes('/rpc/begin_ultra_grant_mail_send')) {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        p_entitlement_id?: string
      }
      const grant = state.grants.find((item) => item.id === body.p_entitlement_id)
      if (!grant || !grant.active) {
        if (grant && grant.status === 'claimed') grant.status = 'failed'
        return jsonResponse({ ok: false, active: false, reason: 'not_active' })
      }
      if (!grant || grant.status !== 'claimed') {
        return jsonResponse({ ok: false, active: true, reason: 'not_claimed' })
      }
      grant.status = 'sending'
      return jsonResponse({
        ok: true,
        active: true,
        entitlement_id: grant.id,
        grant_starts_at: grant.startsAt,
        ends_at: grant.endsAt,
        email: grant.email,
        user_id: USER_ID,
      })
    }

    if (url.includes('/rpc/release_ultra_grant_mail')) {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        p_entitlement_id?: string
      }
      const grant = state.grants.find((item) => item.id === body.p_entitlement_id)
      if (grant && grant.status !== 'sent' && grant.status !== 'skipped_legacy') {
        grant.status = 'failed'
      }
      return jsonResponse({ ok: true, released: true })
    }

    if (url.includes('/rpc/complete_ultra_grant_mail')) {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        p_entitlement_id?: string
      }
      const grant = state.grants.find((item) => item.id === body.p_entitlement_id)
      if (!grant || grant.status !== 'sending') {
        return jsonResponse({ ok: false, reason: 'not_sending' })
      }
      grant.status = 'sent'
      return jsonResponse({ ok: true, already_sent: false })
    }

    if (url.includes('https://api.resend.com/emails')) {
      state.resend += 1
      const headers = new Headers(init?.headers)
      state.lastIdempotency = headers.get('Idempotency-Key')
      if (state.lastIdempotency) state.resendKeys.push(state.lastIdempotency)
      state.lastResend = JSON.parse(String(init?.body ?? '{}')) as Record<
        string,
        unknown
      >
      const status = state.resendStatuses.shift() ?? 200
      if (status === 429) {
        return jsonResponse({ error: 'rate' }, 429, { 'Retry-After': '1' })
      }
      if (status >= 400) return jsonResponse({ error: 'fail' }, status)
      return jsonResponse({ id: `email_${state.resend}` })
    }

    return jsonResponse({ error: `unexpected ${url}` }, 500)
  }) as typeof fetch

  return impl
}

async function invoke(
  state: FetchState,
  body?: unknown,
): Promise<Response> {
  state.subrequests = 0
  return handleUltraGrantMail(
    { request: request({ token: 'admin-token', body }), env: ENV },
    {
      fetchImpl: mockFetch(state),
      sleep: async (ms) => {
        state.sleeps.push(ms)
      },
    },
  )
}

describe('/api/ultra-grant-mail', () => {
  it('rejects missing JWT', async () => {
    const response = await handleUltraGrantMail(
      { request: request({ token: null }), env: ENV },
      { fetchImpl: mockFetch(baseState()) },
    )
    expect(response.status).toBe(401)
  })

  it('rejects a non-admin caller', async () => {
    const response = await handleUltraGrantMail(
      { request: request({ token: 'user-token' }), env: ENV },
      { fetchImpl: mockFetch(baseState({ admin: false })) },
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
    const fetchImpl = mockFetch(baseState())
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
    const state = baseState()
    const first = await invoke(state)
    const firstBody = (await first.json()) as Record<string, unknown>
    expect(first.status).toBe(200)
    expect(state.resend).toBe(1)
    expect(state.lastResend?.to).toEqual(['learner@example.test'])
    expect(state.lastResend?.cc).toBeUndefined()
    expect(state.lastResend?.bcc).toBeUndefined()
    expect(state.lastIdempotency).toBe(
      `ultra-grant-mail:${GRANT_ID}:${STARTS}`,
    )
    expect(firstBody.remaining).toBe(0)
    expect(firstBody.inFlight).toBe(0)
    expect(firstBody).not.toHaveProperty('email')
    expect(JSON.stringify(firstBody)).not.toContain('@')

    const second = await invoke(state)
    expect(second.status).toBe(200)
    expect(state.resend).toBe(1)
  })

  it('releases the claim when Resend fails and allows retry', async () => {
    const state = baseState({ resendStatuses: [500] })
    const fail = await invoke(state)
    expect(fail.status).toBe(502)
    expect(state.grants[0]?.status).toBe('failed')

    const retry = await invoke(state)
    expect(retry.status).toBe(200)
    expect(state.grants[0]?.status).toBe('sent')
    expect(state.resend).toBe(2)
  })

  it('does not send when the grant is revoked before send', async () => {
    const state = baseState()
    const fetchImpl = mockFetch(state)
    const wrapped: typeof fetch = (async (input, init) => {
      const url = String(input)
      if (url.includes('/rpc/claim_ultra_grant_mail')) {
        const response = await fetchImpl(input, init)
        state.grants[0]!.active = false
        return response
      }
      return fetchImpl(input, init)
    }) as typeof fetch

    state.subrequests = 0
    const response = await handleUltraGrantMail(
      { request: request({ token: 'admin-token' }), env: ENV },
      { fetchImpl: wrapped, sleep: async () => undefined },
    )
    expect(state.resend).toBe(0)
    expect(state.grants[0]?.status).toBe('failed')
    expect(response.status).toBe(200)
  })

  it('skips legacy grants without sending mail', async () => {
    const state = baseState()
    state.grants[0]!.status = 'skipped_legacy'
    const response = await invoke(state)
    const body = (await response.json()) as { skipped: number; sent: number; remaining: number }
    expect(response.status).toBe(200)
    expect(body.sent).toBe(0)
    expect(body.remaining).toBe(0)
    expect(state.resend).toBe(0)
  })

  it('aborts immediately when Resend stays rate limited', async () => {
    const state = baseState({ resendStatuses: [429, 429] })
    const response = await invoke(state)
    expect(response.status).toBe(429)
    expect(state.resend).toBe(2)
    expect(state.grants[0]?.status).toBe('failed')
  })

  it('retries a 429 once and counts the retry as a subrequest', async () => {
    const state = baseState({ resendStatuses: [429, 200] })
    const response = await invoke(state)
    expect(response.status).toBe(200)
    expect(state.resend).toBe(2)
    expect(state.sleeps).toEqual([1000])
    expect(state.grants[0]?.status).toBe('sent')
    expect(state.maxSubrequests).toBeLessThan(50)
  })

  it('still sends later recipients when the first address fails', async () => {
    const state = baseState({
      grants: Array.from({ length: 3 }, (_, index) => ({
        id: grantId(index + 1),
        startsAt: STARTS,
        endsAt: ENDS,
        email: `member${index + 1}@example.test`,
        active: true,
        status: 'pending' as const,
      })),
      resendStatuses: [500, 200, 200],
    })
    const response = await invoke(state, { groupId: GROUP_ID })
    const body = (await response.json()) as { sent: number; failed: number }
    expect(body.sent).toBe(2)
    expect(body.failed).toBe(1)
    expect(state.grants.filter((grant) => grant.status === 'sent')).toHaveLength(2)
    expect(state.resend).toBe(3)
  })

  it('sends later recipients after a full batch of failures', async () => {
    const state = baseState({
      grants: Array.from({ length: 7 }, (_, index) => ({
        id: grantId(index + 1),
        startsAt: STARTS,
        endsAt: ENDS,
        email: `member${index + 1}@example.test`,
        active: true,
        status: 'pending' as const,
      })),
      resendStatuses: [500, 500, 500, 500, 500, 200, 200],
    })

    const first = await invoke(state, { groupId: GROUP_ID })
    const firstBody = (await first.json()) as {
      sent: number
      failed: number
      remaining: number
      attemptedIds: string[]
    }
    expect(first.status).toBe(502)
    expect(firstBody.sent).toBe(0)
    expect(firstBody.failed).toBe(5)
    expect(firstBody.remaining).toBe(2)
    expect(firstBody.attemptedIds).toEqual([1, 2, 3, 4, 5].map(grantId))

    const second = await invoke(state, {
      groupId: GROUP_ID,
      excludeIds: firstBody.attemptedIds,
    })
    const secondBody = (await second.json()) as { sent: number; remaining: number }
    expect(second.status).toBe(200)
    expect(secondBody.sent).toBe(2)
    expect(secondBody.remaining).toBe(0)
    expect(state.grants.filter((grant) => grant.status === 'sent')).toHaveLength(2)
    expect(state.grants.filter((grant) => grant.status === 'failed')).toHaveLength(5)
  })

  it('sends a group of 20 exactly once across sequential batches', async () => {
    const state = baseState({
      grants: Array.from({ length: 20 }, (_, index) => ({
        id: grantId(index + 1),
        startsAt: STARTS,
        endsAt: ENDS,
        email: `member${index + 1}@example.test`,
        active: true,
        status: 'pending' as const,
      })),
    })

    let remaining = 20
    let calls = 0
    while (remaining > 0 && calls < 10) {
      const response = await invoke(state, { groupId: GROUP_ID })
      const body = (await response.json()) as {
        sent: number
        remaining: number
        email?: unknown
      }
      expect(response.status).toBe(200)
      expect(body.email).toBeUndefined()
      expect(JSON.stringify(body)).not.toContain('@')
      expect(state.subrequests).toBeLessThan(50)
      expect(state.subrequests).toBeLessThanOrEqual(
        ULTRA_GRANT_MAIL_SUBREQUEST_BUDGET,
      )
      remaining = body.remaining
      calls += 1
    }

    expect(calls).toBe(4)
    expect(state.resend).toBe(20)
    expect(new Set(state.resendKeys).size).toBe(20)
    expect(state.grants.every((grant) => grant.status === 'sent')).toBe(true)

    const again = await invoke(state, { groupId: GROUP_ID })
    expect(again.status).toBe(200)
    expect(state.resend).toBe(20)
  })

  it('keeps each invocation under 50 subrequests in the 429 worst case', async () => {
    const state = baseState({
      grants: Array.from({ length: 5 }, (_, index) => ({
        id: grantId(index + 1),
        startsAt: STARTS,
        endsAt: ENDS,
        email: `member${index + 1}@example.test`,
        active: true,
        status: 'pending' as const,
      })),
      resendStatuses: [429, 200, 429, 200, 429, 200, 429, 200, 429, 200],
    })
    const response = await invoke(state, { groupId: GROUP_ID })
    expect(response.status).toBe(200)
    expect(state.resend).toBe(10)
    expect(state.subrequests).toBeLessThan(50)
    // auth + admin + list + 5 * (claim + begin + 2 resend + complete) + final list
    expect(state.subrequests).toBe(29)
  })

  it('retries after a mid-batch abort without sending a mail twice', async () => {
    const state = baseState({
      grants: Array.from({ length: 6 }, (_, index) => ({
        id: grantId(index + 1),
        startsAt: STARTS,
        endsAt: ENDS,
        email: `member${index + 1}@example.test`,
        active: true,
        status: 'pending' as const,
      })),
      resendStatuses: [200, 200, 500],
    })

    const first = await invoke(state, { groupId: GROUP_ID })
    const firstBody = (await first.json()) as { sent: number; failed: number; remaining: number }
    expect(first.status).toBe(502)
    expect(firstBody.sent).toBe(4)
    expect(firstBody.failed).toBe(1)
    expect(firstBody.remaining).toBe(1)
    expect(state.resend).toBe(5)

    const second = await invoke(state, { groupId: GROUP_ID })
    expect(second.status).toBe(200)
    const third = await invoke(state, { groupId: GROUP_ID })
    expect(third.status).toBe(200)
    expect(state.grants.every((grant) => grant.status === 'sent')).toBe(true)
    expect(new Set(state.resendKeys).size).toBe(6)
  })

  it('reports a fresh sending row as in flight and not as success', async () => {
    const state = baseState()
    state.grants[0]!.status = 'sending'
    const response = await invoke(state)
    const body = (await response.json()) as {
      ok: boolean
      remaining: number
      inFlight: number
      sent: number
    }
    expect(response.status).toBe(200)
    expect(body.ok).toBe(false)
    expect(body.sent).toBe(0)
    expect(body.remaining).toBe(0)
    expect(body.inFlight).toBe(1)
    expect(state.resend).toBe(0)
    expect(JSON.stringify(body)).not.toContain('@')
  })

  it('does not report success when the closing lookup fails', async () => {
    const state = baseState({ failClosingList: true })
    const response = await invoke(state)
    const body = (await response.json()) as { ok?: boolean; inFlight?: number }
    expect(response.status).toBe(503)
    expect(body.ok).not.toBe(true)
    expect(body.inFlight).toBeUndefined()
    expect(state.resend).toBe(1)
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

describe('sendUltraGrantMail batch loop', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('calls the endpoint until remaining is 0', async () => {
    const remainingQueue = [15, 10, 5, 0]
    let batch = 0
    const fetchMock = vi.fn(async () => {
      const remaining = remainingQueue.shift() ?? 0
      const start = batch * 5
      batch += 1
      return jsonResponse({
        ok: true,
        sent: 5,
        skipped: 0,
        failed: 0,
        remaining,
        inFlight: 0,
        attemptedIds: Array.from({ length: 5 }, (_, index) => grantId(start + index + 1)),
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await sendUltraGrantMail({
      mode: 'supabase',
      accessToken: 'admin-token',
      request: { groupId: GROUP_ID },
    })
    expect(result).toEqual({
      ok: true,
      sent: 20,
      skipped: 0,
      failed: 0,
      remaining: 0,
    })
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  it('aborts when a batch makes no progress', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        ok: true,
        sent: 0,
        skipped: 0,
        failed: 0,
        remaining: 4,
        attemptedIds: [],
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await sendUltraGrantMail({
      mode: 'supabase',
      accessToken: 'admin-token',
      request: { groupId: GROUP_ID },
    })
    expect(result.ok).toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('continues after a failed batch and reports sent and failed counts', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { excludeIds?: string[] }
      const exclude = new Set(body.excludeIds ?? [])
      if (exclude.size === 0) {
        return jsonResponse({
          ok: false,
          sent: 0,
          skipped: 0,
          failed: 5,
          remaining: 2,
          attemptedIds: [1, 2, 3, 4, 5].map(grantId),
        }, 502)
      }
      return jsonResponse({
        ok: true,
        sent: 2,
        skipped: 0,
        failed: 0,
        remaining: 0,
        inFlight: 0,
        attemptedIds: [6, 7].map(grantId),
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await sendUltraGrantMail({
      mode: 'supabase',
      accessToken: 'admin-token',
      request: { groupId: GROUP_ID },
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.message).toBe('Ultra ist aktiv. 2 E-Mail(s) gesendet, 5 fehlgeschlagen.')
    }
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('stops when only already attempted failures remain', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        ok: false,
        sent: 0,
        skipped: 0,
        failed: 3,
        remaining: 0,
        inFlight: 0,
        attemptedIds: [1, 2, 3].map(grantId),
      }, 502),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await sendUltraGrantMail({
      mode: 'supabase',
      accessToken: 'admin-token',
      request: { groupId: GROUP_ID },
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.message).toContain('0 E-Mail(s) gesendet, 3 fehlgeschlagen')
    }
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('aborts immediately on 401, 403, 429, and an invalid response', async () => {
    for (const status of [401, 403, 429]) {
      const fetchMock = vi.fn(async () => jsonResponse({ ok: false }, status))
      vi.stubGlobal('fetch', fetchMock)
      const result = await sendUltraGrantMail({
        mode: 'supabase',
        accessToken: 'admin-token',
        request: { groupId: GROUP_ID },
      })
      expect(result.ok).toBe(false)
      expect(fetchMock).toHaveBeenCalledTimes(1)
      vi.unstubAllGlobals()
    }

    const invalid = vi.fn(async () => new Response('nope', { status: 200 }))
    vi.stubGlobal('fetch', invalid)
    const bad = await sendUltraGrantMail({
      mode: 'supabase',
      accessToken: 'admin-token',
      request: { groupId: GROUP_ID },
    })
    expect(bad.ok).toBe(false)
    expect(invalid).toHaveBeenCalledTimes(1)
  })

  it('does not treat remaining 0 with inFlight 1 as success', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        ok: false,
        sent: 0,
        skipped: 0,
        failed: 0,
        remaining: 0,
        inFlight: 1,
        attemptedIds: [],
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await sendUltraGrantMail({
      mode: 'supabase',
      accessToken: 'admin-token',
      request: { userId: USER_ID },
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.retryable).toBe(true)
      expect(result.message).toBe(
        'Ultra ist aktiv. Für 1 E-Mail ist der Versand noch nicht bestätigt. Bitte in 2 Minuten erneut versuchen.',
      )
    }
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('does not treat a missing inFlight value as success', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        ok: true,
        sent: 1,
        skipped: 0,
        failed: 0,
        remaining: 0,
        attemptedIds: [GRANT_ID],
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await sendUltraGrantMail({
      mode: 'supabase',
      accessToken: 'admin-token',
      request: { userId: USER_ID },
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.retryable).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('stays successful when remaining, failed, and inFlight are all 0', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        ok: true,
        sent: 1,
        skipped: 0,
        failed: 0,
        remaining: 0,
        inFlight: 0,
        attemptedIds: [GRANT_ID],
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await sendUltraGrantMail({
      mode: 'supabase',
      accessToken: 'admin-token',
      request: { userId: USER_ID },
    })
    expect(result).toEqual({
      ok: true,
      sent: 1,
      skipped: 0,
      failed: 0,
      remaining: 0,
    })
  })
})
