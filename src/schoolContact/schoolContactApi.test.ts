import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleSchoolContact } from '../../functions/lib/handleSchoolContact'

const ENV = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-test-key',
  SCHOOL_CONTACT_IP_SALT: 'test-salt',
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
    const fetchImpl = vi.fn(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          id: '11111111-1111-4111-8111-111111111111',
          status: 'neu',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    const response = await handleSchoolContact(
      { request: post(validBody), env: ENV },
      { fetchImpl },
    )
    expect(response.status).toBe(200)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.ok).toBe(true)
    expect(json.id).toBe('11111111-1111-4111-8111-111111111111')

    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const call = fetchImpl.mock.calls[0] as unknown as [
      string,
      RequestInit | undefined,
    ]
    const rpcBody = JSON.parse(String(call[1]?.body)) as Record<string, unknown>
    expect(rpcBody.p_school_name).toBe('Test Gymnasium')
    expect(typeof rpcBody.p_submitter_ip_hash).toBe('string')
    expect(String(rpcBody.p_submitter_ip_hash)).toHaveLength(64)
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
})
