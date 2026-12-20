import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleSchoolContact } from '../../functions/lib/handleSchoolContact'

const ENV = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-test-key',
  SUPABASE_ANON_KEY: 'anon-test-key',
  SCHOOL_CONTACT_IP_SALT: 'test-salt',
}

function rpcOkResponse(): Response {
  return new Response(
    JSON.stringify({
      ok: true,
      id: '11111111-1111-4111-8111-111111111111',
      status: 'neu',
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  )
}

function parseRpcBody(
  fetchImpl: ReturnType<typeof vi.fn>,
  callIndex = -1,
): Record<string, unknown> {
  const calls = fetchImpl.mock.calls as unknown as Array<
    [string, RequestInit | undefined]
  >
  const index = callIndex < 0 ? calls.length + callIndex : callIndex
  const call = calls[index]
  return JSON.parse(String(call[1]?.body)) as Record<string, unknown>
}

const validBody = {
  schoolName: 'Test Gymnasium',
  schoolType: 'Gymnasium',
  address: 'Musterstraße 1, 10115 Berlin',
  website: 'https://test.schule',
  contactName: 'Max Mustermann',
  phone: '+49 30 123456',
  email: 'max@test.schule',
  itAdminName: 'IT Team',
  itAdminEmail: 'it@test.schule',
  estimatedUsers: 80,
  message: 'Pilot',
  referrerNote: 'Kollegin',
  companyUrl: '',
}

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request('https://example.test/api/school-contact', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'CF-Connecting-IP': '203.0.113.10',
      ...headers,
    },
    body: JSON.stringify(body),
  })
}

describe('school contact Pages Function handler', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('accepts a valid submission via service_role RPC', async () => {
    const fetchImpl = vi.fn(async () => rpcOkResponse())

    const response = await handleSchoolContact(
      { request: post(validBody), env: ENV },
      { fetchImpl },
    )
    expect(response.status).toBe(200)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.ok).toBe(true)
    expect(json.id).toBe('11111111-1111-4111-8111-111111111111')

    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const rpcBody = parseRpcBody(fetchImpl)
    expect(rpcBody.p_school_name).toBe('Test Gymnasium')
    expect(rpcBody.p_referrer_note).toBe('Kollegin')
    expect(typeof rpcBody.p_submitter_ip_hash).toBe('string')
    expect(String(rpcBody.p_submitter_ip_hash)).toHaveLength(64)
    expect(rpcBody.p_submitted_by).toBeNull()
  })

  it('forwards Empfehler and surfaces referral_prize_id from submit RPC', async () => {
    const prizeId = '22222222-2222-4222-8222-222222222222'
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            ok: true,
            id: '11111111-1111-4111-8111-111111111111',
            status: 'neu',
            referral_prize_id: prizeId,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    )

    const response = await handleSchoolContact(
      {
        request: post({ ...validBody, referrerNote: 'FREUND99' }),
        env: ENV,
      },
      { fetchImpl },
    )
    expect(response.status).toBe(200)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.ok).toBe(true)
    expect(json.referralPrizeId).toBe(prizeId)

    const rpcBody = parseRpcBody(fetchImpl)
    expect(rpcBody.p_referrer_note).toBe('FREUND99')
    expect(rpcBody.p_submitted_by).toBeNull()
  })

  it('ignores spoofed body.userId when no Bearer token is present', async () => {
    const fetchImpl = vi.fn(async () => rpcOkResponse())
    const spoofed = '99999999-9999-4999-8999-999999999999'

    const response = await handleSchoolContact(
      {
        request: post({ ...validBody, userId: spoofed }),
        env: ENV,
      },
      { fetchImpl },
    )
    expect(response.status).toBe(200)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const rpcUrl = String(
      (fetchImpl.mock.calls[0] as unknown as [string])[0],
    )
    expect(rpcUrl).toContain('/rest/v1/rpc/submit_school_contact')
    expect(rpcUrl).not.toContain('/auth/v1/user')
    const rpcBody = parseRpcBody(fetchImpl)
    expect(rpcBody.p_submitted_by).toBeNull()
    expect(rpcBody.p_submitted_by).not.toBe(spoofed)
  })

  it('sets p_submitted_by from verified Bearer user, never spoofed body.userId', async () => {
    const verifiedId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const spoofed = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes('/auth/v1/user')) {
        return new Response(
          JSON.stringify({ id: verifiedId, email: 'user@example.test' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return rpcOkResponse()
    })

    const response = await handleSchoolContact(
      {
        request: post(
          { ...validBody, userId: spoofed },
          { Authorization: 'Bearer user-access-token' },
        ),
        env: ENV,
      },
      { fetchImpl },
    )
    expect(response.status).toBe(200)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    const authUrl = String(
      (fetchImpl.mock.calls[0] as unknown as [string])[0],
    )
    expect(authUrl).toContain('/auth/v1/user')
    const rpcBody = parseRpcBody(fetchImpl)
    expect(rpcBody.p_submitted_by).toBe(verifiedId)
    expect(rpcBody.p_submitted_by).not.toBe(spoofed)
  })

  it('treats invalid Bearer tokens as anonymous (p_submitted_by null)', async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes('/auth/v1/user')) {
        return new Response(JSON.stringify({ error: 'invalid' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return rpcOkResponse()
    })

    const response = await handleSchoolContact(
      {
        request: post(
          { ...validBody, userId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' },
          { Authorization: 'Bearer expired-token' },
        ),
        env: ENV,
      },
      { fetchImpl },
    )
    expect(response.status).toBe(200)
    const rpcBody = parseRpcBody(fetchImpl)
    expect(rpcBody.p_submitted_by).toBeNull()
  })

  it('rejects honeypot spam with 400', async () => {
    const fetchImpl = vi.fn()
    const response = await handleSchoolContact(
      {
        request: post({ ...validBody, companyUrl: 'https://spam.example' }),
        env: ENV,
      },
      { fetchImpl },
    )
    expect(response.status).toBe(400)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.code).toBe('spam')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('rejects invalid or too-long payloads with 400', async () => {
    const fetchImpl = vi.fn()
    const tooLong = await handleSchoolContact(
      {
        request: post({
          ...validBody,
          schoolName: 'x'.repeat(201),
        }),
        env: ENV,
      },
      { fetchImpl },
    )
    expect(tooLong.status).toBe(400)

    const invalidEmail = await handleSchoolContact(
      {
        request: post({ ...validBody, email: 'not-an-email' }),
        env: ENV,
      },
      { fetchImpl },
    )
    expect(invalidEmail.status).toBe(400)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('returns 429 when the RPC reports rate_limited', async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ ok: false, reason: 'rate_limited' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    const response = await handleSchoolContact(
      { request: post(validBody), env: ENV },
      { fetchImpl },
    )
    expect(response.status).toBe(429)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.code).toBe('rate_limited')
  })

  it('returns 503 when the Supabase RPC is unreachable', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error('upstream down')
    })
    const response = await handleSchoolContact(
      { request: post(validBody), env: ENV },
      { fetchImpl },
    )
    expect(response.status).toBe(503)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.code).toBe('rpc_unavailable')
  })

  it('returns 503 when secrets are missing', async () => {
    const response = await handleSchoolContact({
      request: post(validBody),
      env: {},
    })
    expect(response.status).toBe(503)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.code).toBe('missing_secrets')
  })

  it('submits anonymously when fetchImpl rejects a foreign this (workerd Illegal invocation)', async () => {
    const fetchImpl = createStrictFetchImpl(async () => rpcOkResponse())

    const response = await handleSchoolContact(
      { request: post(validBody), env: ENV },
      { fetchImpl },
    )
    expect(response.status).toBe(200)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.ok).toBe(true)
    expect(json.id).toBe('11111111-1111-4111-8111-111111111111')

    expect(fetchImpl.calls).toHaveLength(1)
    const rpcBody = JSON.parse(String(fetchImpl.calls[0]?.[1]?.body)) as Record<
      string,
      unknown
    >
    expect(rpcBody.p_submitted_by).toBeNull()
  })

  it('sets p_submitted_by from Bearer auth when fetchImpl rejects a foreign this', async () => {
    const verifiedId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const fetchImpl = createStrictFetchImpl(async (input) => {
      if (String(input).includes('/auth/v1/user')) {
        return new Response(
          JSON.stringify({ id: verifiedId, email: 'user@example.test' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return rpcOkResponse()
    })

    const response = await handleSchoolContact(
      {
        request: post(validBody, { Authorization: 'Bearer user-access-token' }),
        env: ENV,
      },
      { fetchImpl },
    )
    expect(response.status).toBe(200)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.ok).toBe(true)

    expect(fetchImpl.calls).toHaveLength(2)
    expect(String(fetchImpl.calls[0]?.[0])).toContain('/auth/v1/user')
    const rpcBody = JSON.parse(String(fetchImpl.calls[1]?.[1]?.body)) as Record<
      string,
      unknown
    >
    expect(rpcBody.p_submitted_by).toBe(verifiedId)
  })
})

/**
 * Mimic Cloudflare Workers `fetch`: throw if invoked with a non-global `this`
 * (e.g. `options.fetchImpl(...)` binds `this` to the options object).
 */
function createStrictFetchImpl(
  impl: (
    input: RequestInfo | URL,
    init?: RequestInit,
  ) => Promise<Response>,
): typeof fetch & { calls: Array<[RequestInfo | URL, RequestInit | undefined]> } {
  const calls: Array<[RequestInfo | URL, RequestInit | undefined]> = []
  const fetchImpl = async function (
    this: unknown,
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> {
    if (this !== undefined && this !== globalThis) {
      throw new TypeError('Illegal invocation')
    }
    calls.push([input, init])
    return impl(input, init)
  }
  return Object.assign(fetchImpl, { calls }) as typeof fetch & {
    calls: Array<[RequestInfo | URL, RequestInit | undefined]>
  }
}
