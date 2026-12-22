import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  clientIp,
  handleFeedback,
  MAX_BODY_BYTES,
  readCappedJsonBody,
  type FeedbackEnv,
} from '../../functions/lib/handleFeedback'
import { methodNotAllowed, withCors } from '../../functions/lib/http'
import {
  buildFeedbackEmailHtml,
  escapeHtml,
  normalizeFeedbackInput,
  validateFeedbackInput,
} from './rules'

/** Mirrors functions/api/feedback.ts onRequest without Cloudflare PagesFunction types. */
async function feedbackOnRequest(context: {
  request: Request
  env: FeedbackEnv
}): Promise<Response> {
  if (context.request.method === 'OPTIONS') {
    return withCors(context.request, new Response(null, { status: 204 }))
  }
  if (context.request.method !== 'POST') {
    return withCors(context.request, methodNotAllowed(['POST', 'OPTIONS']))
  }
  return withCors(context.request, await handleFeedback(context))
}

const ENV: FeedbackEnv = {
  RESEND_API_KEY: 're_test_key',
  FEEDBACK_TO_EMAIL: 'feedback@fibuflow.cloud',
  FEEDBACK_FROM_EMAIL: 'FibuFlow Feedback <noreply@fibuflow.cloud>',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-test-key',
  SCHOOL_CONTACT_IP_SALT: 'test-salt',
  APP_ORIGIN: 'https://fibuflow.cloud',
}

const validBody = {
  category: 'fehler',
  message: 'Hier ist ein reproduzierbarer Fehler beim Speichern.',
  name: 'Max Mustermann',
  email: 'max@example.com',
  pageContext: '/ueben/abschluss',
  companyUrl: '',
}

function resendOk(): Response {
  return new Response(JSON.stringify({ id: 'email_123' }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

function rateLimitAllowed(remaining = 4): Response {
  return new Response(
    JSON.stringify({
      allowed: true,
      retry_after_seconds: 0,
      remaining,
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  )
}

function rateLimitDenied(retryAfter = 42): Response {
  return new Response(
    JSON.stringify({
      allowed: false,
      retry_after_seconds: retryAfter,
      remaining: 0,
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  )
}

function isRateLimitUrl(url: string): boolean {
  return url.includes('/rest/v1/rpc/consume_feedback_rate_limit')
}

function isResendUrl(url: string): boolean {
  return url.includes('api.resend.com/emails')
}

/** Default fetch: allow rate limit + succeed Resend. */
function createFetchImpl(
  overrides: {
    rateLimit?: () => Response | Promise<Response>
    resend?: () => Response | Promise<Response>
  } = {},
) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (isRateLimitUrl(url)) {
      return overrides.rateLimit ? overrides.rateLimit() : rateLimitAllowed()
    }
    if (isResendUrl(url)) {
      return overrides.resend ? overrides.resend() : resendOk()
    }
    throw new Error(`Unexpected fetch: ${url}`)
  })
}

function post(
  body: unknown,
  headers: Record<string, string> = {},
): Request {
  const payload = typeof body === 'string' ? body : JSON.stringify(body)
  return new Request('https://fibuflow.cloud/api/feedback', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://fibuflow.cloud',
      'CF-Connecting-IP': '203.0.113.10',
      ...headers,
    },
    body: payload,
  })
}

function streamingRequest(
  chunks: Uint8Array[],
  headers: Record<string, string> = {},
  onCancel?: () => void,
): Request {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk)
      controller.close()
    },
    cancel() {
      onCancel?.()
    },
  })
  return new Request('https://fibuflow.cloud/api/feedback', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://fibuflow.cloud',
      'CF-Connecting-IP': '203.0.113.10',
      ...headers,
    },
    // Node fetch requires duplex when body is a stream.
    duplex: 'half',
    body: stream,
  } as RequestInit)
}

describe('feedback rules', () => {
  it('normalizes and validates a complete payload', () => {
    const input = normalizeFeedbackInput({
      category: 'verbesserung',
      message: '  Bitte dunkles Theme.  ',
      name: '  Anna  ',
      email: '  Anna@Example.COM ',
      pageContext: ' Einstellungen ',
    })
    expect(input).toEqual({
      category: 'verbesserung',
      message: 'Bitte dunkles Theme.',
      name: 'Anna',
      email: 'anna@example.com',
      pageContext: 'Einstellungen',
    })
    expect(validateFeedbackInput(input!)).toBeNull()
  })

  it('rejects short messages and unknown categories', () => {
    expect(
      normalizeFeedbackInput({ category: 'hack', message: 'lang genug hier' }),
    ).toBeNull()
    const short = normalizeFeedbackInput({
      category: 'sonstiges',
      message: 'kurz',
    })
    expect(validateFeedbackInput(short!)).toBe('validation')
  })

  it('rejects invalid optional email and header injection', () => {
    const badEmail = normalizeFeedbackInput({
      category: 'fehler',
      message: 'Eine ausreichend lange Nachricht.',
      email: 'not-an-email',
    })
    expect(validateFeedbackInput(badEmail!)).toBe('invalid_email')

    const injected = normalizeFeedbackInput({
      category: 'fehler',
      message: 'Eine ausreichend lange Nachricht.',
      name: 'Evil\r\nBcc: victim@example.com',
    })
    expect(validateFeedbackInput(injected!)).toBe('header_injection')
  })

  it('HTML-escapes user content in the email body', () => {
    expect(escapeHtml(`<script>alert("x")</script>&'`)).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;&amp;&#39;',
    )
    const html = buildFeedbackEmailHtml({
      input: {
        category: 'fehler',
        message: '<b>bold</b> & "quoted"',
        name: '<img>',
      },
      timestampIso: '2026-01-01T00:00:00.000Z',
    })
    expect(html).toContain('&lt;b&gt;bold&lt;/b&gt; &amp; &quot;quoted&quot;')
    expect(html).toContain('&lt;img&gt;')
    expect(html).not.toContain('<b>bold</b>')
  })
})

describe('clientIp', () => {
  it('uses only CF-Connecting-IP and ignores spoofed X-Forwarded-For', () => {
    const withCf = new Request('https://fibuflow.cloud/api/feedback', {
      headers: {
        'CF-Connecting-IP': '198.51.100.9',
        'X-Forwarded-For': '1.2.3.4',
      },
    })
    expect(clientIp(withCf)).toBe('198.51.100.9')

    const withoutCf = new Request('https://fibuflow.cloud/api/feedback', {
      headers: { 'X-Forwarded-For': '9.9.9.9, 8.8.8.8' },
    })
    expect(clientIp(withoutCf)).toBe('unknown')
  })
})

describe('readCappedJsonBody', () => {
  it('parses a valid body without Content-Length', async () => {
    const bytes = new TextEncoder().encode(JSON.stringify(validBody))
    const result = await readCappedJsonBody(
      streamingRequest([bytes], { 'Content-Length': '' }),
    )
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.body.category).toBe('fehler')
    }
  })

  it('returns too_large from Content-Length fast-path', async () => {
    const result = await readCappedJsonBody(
      post(validBody, { 'Content-Length': String(MAX_BODY_BYTES + 1) }),
    )
    expect(result).toEqual({ ok: false, reason: 'too_large' })
  })

  it('rejects multi-byte UTF-8 payloads over the byte cap even when JS length is under the cap', async () => {
    // € is 3 UTF-8 bytes / 1 JS code unit → ~11k chars ≈ 33k bytes
    const euro = '€'
    const count = Math.ceil((MAX_BODY_BYTES + 100) / 3)
    const message = euro.repeat(count)
    expect(message.length).toBeLessThanOrEqual(MAX_BODY_BYTES)
    expect(new TextEncoder().encode(message).byteLength).toBeGreaterThan(
      MAX_BODY_BYTES,
    )

    const payload = JSON.stringify({
      ...validBody,
      message: `${message} genug text`,
    })
    const encoded = new TextEncoder().encode(payload)
    expect(encoded.byteLength).toBeGreaterThan(MAX_BODY_BYTES)
    expect(payload.length).toBeLessThanOrEqual(encoded.byteLength)

    // Stream in small chunks so the reader hits the byte cap mid-stream.
    const chunkSize = 1024
    const chunks: Uint8Array[] = []
    for (let i = 0; i < encoded.byteLength; i += chunkSize) {
      chunks.push(encoded.subarray(i, i + chunkSize))
    }
    const request = streamingRequest(chunks)
    const body = request.body
    if (!body) throw new Error('expected streaming body')
    let readerCancelCalled = false
    const originalGetReader = body.getReader.bind(body)
    body.getReader = (() => {
      const reader = originalGetReader()
      const originalCancel = reader.cancel.bind(reader)
      reader.cancel = ((...args: Parameters<typeof reader.cancel>) => {
        readerCancelCalled = true
        return originalCancel(...args)
      }) as typeof reader.cancel
      return reader
    }) as typeof body.getReader

    const result = await readCappedJsonBody(request)
    expect(result).toEqual({ ok: false, reason: 'too_large' })
    expect(readerCancelCalled).toBe(true)
  })

  it('returns invalid_utf8 for fatal decode errors', async () => {
    const result = await readCappedJsonBody(
      streamingRequest([new Uint8Array([0xff, 0xfe, 0xfd])]),
    )
    expect(result).toEqual({ ok: false, reason: 'invalid_utf8' })
  })

  it('returns invalid_json for non-object JSON', async () => {
    const result = await readCappedJsonBody(
      streamingRequest([new TextEncoder().encode('"just a string"')]),
    )
    expect(result).toEqual({ ok: false, reason: 'invalid_json' })
  })

  it('handles request.body === null via arrayBuffer fallback', async () => {
    const request = post(validBody)
    Object.defineProperty(request, 'body', { value: null })
    const result = await readCappedJsonBody(request)
    expect(result.ok).toBe(true)
  })
})

describe('feedback Pages Function handler', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('sends a Resend email after a successful rate-limit RPC', async () => {
    const fetchImpl = createFetchImpl()
    const response = await handleFeedback(
      { request: post(validBody), env: ENV },
      {
        fetchImpl,
        nowIso: () => '2026-03-15T12:00:00.000Z',
      },
    )
    expect(response.status).toBe(200)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.ok).toBe(true)

    expect(fetchImpl).toHaveBeenCalledTimes(2)
    const rateCall = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(isRateLimitUrl(rateCall[0])).toBe(true)
    const rateHeaders = rateCall[1].headers as Record<string, string>
    expect(rateHeaders.Authorization).toBe('Bearer service-role-test-key')
    expect(rateHeaders.apikey).toBe('service-role-test-key')
    const rateBody = JSON.parse(String(rateCall[1].body)) as Record<
      string,
      unknown
    >
    expect(typeof rateBody.p_ip_hash).toBe('string')
    expect(String(rateBody.p_ip_hash)).toHaveLength(64)
    expect(rateBody.p_window_seconds).toBe(3600)
    expect(rateBody.p_max_hits).toBe(5)

    const resendCall = fetchImpl.mock.calls[1] as unknown as [
      string,
      RequestInit,
    ]
    expect(resendCall[0]).toBe('https://api.resend.com/emails')
    const payload = JSON.parse(String(resendCall[1].body)) as Record<
      string,
      unknown
    >
    expect(payload.from).toBe('FibuFlow Feedback <noreply@fibuflow.cloud>')
    expect(payload.to).toEqual(['feedback@fibuflow.cloud'])
    expect(payload.reply_to).toBe('max@example.com')
    expect(payload.subject).toBe('[FibuFlow Feedback] Fehler melden')
    expect(String(payload.html)).toContain('2026-03-15T12:00:00.000Z')
  })

  it('omits reply_to when email is empty', async () => {
    const fetchImpl = createFetchImpl()
    await handleFeedback(
      {
        request: post({ ...validBody, email: '', name: '' }),
        env: ENV,
      },
      { fetchImpl },
    )
    const resendCall = fetchImpl.mock.calls.find((call) =>
      isResendUrl(String(call[0])),
    ) as unknown as [string, RequestInit]
    const payload = JSON.parse(String(resendCall[1].body)) as Record<
      string,
      unknown
    >
    expect(payload.reply_to).toBeUndefined()
  })

  it('rejects honeypot spam with 400 for non-empty string', async () => {
    const fetchImpl = createFetchImpl()
    const response = await handleFeedback(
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

  it('rejects non-string honeypot values as spam', async () => {
    const fetchImpl = createFetchImpl()
    const response = await handleFeedback(
      {
        request: post({ ...validBody, companyUrl: { nested: true } }),
        env: ENV,
      },
      { fetchImpl },
    )
    expect(response.status).toBe(400)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.code).toBe('spam')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('rejects header injection in name', async () => {
    const fetchImpl = createFetchImpl()
    const response = await handleFeedback(
      {
        request: post({
          ...validBody,
          name: 'Max\r\nBcc: evil@example.com',
        }),
        env: ENV,
      },
      { fetchImpl },
    )
    expect(response.status).toBe(400)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.code).toBe('validation')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('rejects invalid category and short message', async () => {
    const fetchImpl = createFetchImpl()
    const badCategory = await handleFeedback(
      { request: post({ ...validBody, category: 'hack' }), env: ENV },
      { fetchImpl },
    )
    expect(badCategory.status).toBe(400)

    const short = await handleFeedback(
      { request: post({ ...validBody, message: 'kurz' }), env: ENV },
      { fetchImpl },
    )
    expect(short.status).toBe(400)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('rejects invalid optional email', async () => {
    const fetchImpl = createFetchImpl()
    const response = await handleFeedback(
      {
        request: post({ ...validBody, email: 'nope' }),
        env: ENV,
      },
      { fetchImpl },
    )
    expect(response.status).toBe(400)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.code).toBe('invalid_email')
  })

  it('returns 503 when RESEND or Supabase secrets are missing (fail-closed)', async () => {
    const fetchImpl = createFetchImpl()
    const noResend = await handleFeedback(
      { request: post(validBody), env: { ...ENV, RESEND_API_KEY: '' } },
      { fetchImpl },
    )
    expect(noResend.status).toBe(503)

    const noSupabase = await handleFeedback(
      {
        request: post(validBody),
        env: { ...ENV, SUPABASE_URL: '', SUPABASE_SERVICE_ROLE_KEY: '' },
      },
      { fetchImpl },
    )
    expect(noSupabase.status).toBe(503)
    const json = (await noSupabase.json()) as Record<string, unknown>
    expect(json.code).toBe('missing_secrets')
    expect(String(json.error)).not.toMatch(/re_|secret|key|service/i)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('returns 429 with Retry-After when the rate-limit RPC denies', async () => {
    const fetchImpl = createFetchImpl({
      rateLimit: () => rateLimitDenied(77),
    })
    const response = await handleFeedback(
      { request: post(validBody), env: ENV },
      { fetchImpl },
    )
    expect(response.status).toBe(429)
    expect(response.headers.get('Retry-After')).toBe('77')
    const json = (await response.json()) as Record<string, unknown>
    expect(json.code).toBe('rate_limited')
    expect(fetchImpl.mock.calls.every((c) => !isResendUrl(String(c[0])))).toBe(
      true,
    )
  })

  it('fail-closes with 503 when the rate-limit RPC errors or returns malformed JSON', async () => {
    const httpError = createFetchImpl({
      rateLimit: () =>
        new Response('boom', { status: 500 }),
    })
    const errResponse = await handleFeedback(
      { request: post(validBody), env: ENV },
      { fetchImpl: httpError },
    )
    expect(errResponse.status).toBe(503)

    const malformed = createFetchImpl({
      rateLimit: () =>
        new Response(JSON.stringify(['not', 'an', 'object']), {
          status: 200,
        }),
    })
    const badJson = await handleFeedback(
      { request: post(validBody), env: ENV },
      { fetchImpl: malformed },
    )
    expect(badJson.status).toBe(503)
  })

  it('fail-closes with 503 when the rate-limit RPC times out', async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (isRateLimitUrl(url)) {
        return await new Promise<Response>((_resolve, reject) => {
          const signal = init?.signal
          if (signal?.aborted) {
            reject(new DOMException('Aborted', 'AbortError'))
            return
          }
          signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'))
          })
        })
      }
      return resendOk()
    })
    const response = await handleFeedback(
      { request: post(validBody), env: ENV },
      { fetchImpl, rpcTimeoutMs: 20 },
    )
    expect(response.status).toBe(503)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.code).toBe('rate_limit_unavailable')
  })

  it('buckets missing CF-Connecting-IP as unknown and still rate-limits', async () => {
    const fetchImpl = createFetchImpl()
    const request = post(validBody)
    // Rebuild without CF header but with spoofable XFF.
    const spoofed = new Request(request.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://fibuflow.cloud',
        'X-Forwarded-For': '203.0.113.99',
      },
      body: JSON.stringify(validBody),
    })
    expect(clientIp(spoofed)).toBe('unknown')
    const response = await handleFeedback(
      { request: spoofed, env: ENV },
      { fetchImpl },
    )
    expect(response.status).toBe(200)
    const rateCall = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    const rateBody = JSON.parse(String(rateCall[1].body)) as Record<
      string,
      unknown
    >
    // Same salt + 'unknown' → deterministic hash (not the XFF IP).
    const expectedUnknownHash = await (async () => {
      const { hashSubmitterIp } = await import(
        '../../functions/lib/handleFeedback'
      )
      return hashSubmitterIp('unknown', 'test-salt')
    })()
    expect(rateBody.p_ip_hash).toBe(expectedUnknownHash)
  })

  it('handles concurrent submissions via the shared RPC (mixed allow/deny)', async () => {
    let hits = 0
    const fetchImpl = createFetchImpl({
      rateLimit: () => {
        hits += 1
        return hits <= 5 ? rateLimitAllowed(5 - hits) : rateLimitDenied(30)
      },
    })
    const results = await Promise.all(
      Array.from({ length: 7 }, () =>
        handleFeedback(
          { request: post(validBody), env: ENV },
          { fetchImpl },
        ),
      ),
    )
    const statuses = results.map((r) => r.status).sort((a, b) => a - b)
    expect(statuses.filter((s) => s === 200)).toHaveLength(5)
    expect(statuses.filter((s) => s === 429)).toHaveLength(2)
    expect(
      fetchImpl.mock.calls.filter((c) => isResendUrl(String(c[0]))),
    ).toHaveLength(5)
  })

  it('returns 502 when Resend fails or times out', async () => {
    const failFetch = createFetchImpl({
      resend: () =>
        new Response(JSON.stringify({ message: 'internal boom' }), {
          status: 500,
        }),
    })
    const fail = await handleFeedback(
      { request: post(validBody), env: ENV },
      { fetchImpl: failFetch },
    )
    expect(fail.status).toBe(502)
    const failJson = (await fail.json()) as Record<string, unknown>
    expect(failJson.code).toBe('email_failed')
    expect(String(failJson.error)).not.toContain('internal boom')

    const timeoutFetch = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (isRateLimitUrl(url)) return rateLimitAllowed()
        return await new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'))
          })
        })
      },
    )
    const timedOut = await handleFeedback(
      { request: post(validBody), env: ENV },
      { fetchImpl: timeoutFetch, resendTimeoutMs: 20 },
    )
    expect(timedOut.status).toBe(502)
  })

  it('rejects non-JSON content type', async () => {
    const fetchImpl = createFetchImpl()
    const response = await handleFeedback(
      {
        request: post(validBody, { 'Content-Type': 'text/plain' }),
        env: ENV,
      },
      { fetchImpl },
    )
    expect(response.status).toBe(415)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('rejects disallowed Origin when APP_ORIGIN is set', async () => {
    const fetchImpl = createFetchImpl()
    const response = await handleFeedback(
      {
        request: post(validBody, { Origin: 'https://evil.example' }),
        env: ENV,
      },
      { fetchImpl },
    )
    expect(response.status).toBe(403)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('returns 413 for oversized streamed bodies', async () => {
    const fetchImpl = createFetchImpl()
    const huge = 'x'.repeat(MAX_BODY_BYTES + 50)
    const response = await handleFeedback(
      {
        request: post({ ...validBody, message: huge }),
        env: ENV,
      },
      { fetchImpl },
    )
    expect(response.status).toBe(413)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.code).toBe('payload_too_large')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('uses default from/to when env overrides are absent', async () => {
    const fetchImpl = createFetchImpl()
    await handleFeedback(
      {
        request: post(validBody),
        env: {
          RESEND_API_KEY: 're_test_key',
          SUPABASE_URL: 'https://example.supabase.co',
          SUPABASE_SERVICE_ROLE_KEY: 'service-role-test-key',
          APP_ORIGIN: 'https://fibuflow.cloud',
        },
      },
      { fetchImpl },
    )
    const resendCall = fetchImpl.mock.calls.find((call) =>
      isResendUrl(String(call[0])),
    ) as unknown as [string, RequestInit]
    const payload = JSON.parse(String(resendCall[1].body)) as Record<
      string,
      unknown
    >
    expect(payload.from).toBe('FibuFlow Feedback <noreply@fibuflow.cloud>')
    expect(payload.to).toEqual(['feedback@fibuflow.cloud'])
  })
})

describe('feedback Pages Function CORS / method integration', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('answers OPTIONS with CORS and 204', async () => {
    const request = new Request('https://fibuflow.cloud/api/feedback', {
      method: 'OPTIONS',
      headers: { Origin: 'https://fibuflow.cloud' },
    })
    const response = await feedbackOnRequest({ request, env: ENV })
    expect(response.status).toBe(204)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
      'https://fibuflow.cloud',
    )
    expect(response.headers.get('Access-Control-Allow-Methods')).toContain(
      'POST',
    )
  })

  it('rejects disallowed methods with 405 and Allow header', async () => {
    const request = new Request('https://fibuflow.cloud/api/feedback', {
      method: 'GET',
      headers: { Origin: 'https://fibuflow.cloud' },
    })
    const response = await feedbackOnRequest({ request, env: ENV })
    expect(response.status).toBe(405)
    expect(response.headers.get('Allow')).toContain('POST')
  })

  it('accepts POST through the Pages Function entry path', async () => {
    const fetchImpl = createFetchImpl()
    const response = await withCors(
      post(validBody),
      await handleFeedback(
        { request: post(validBody), env: ENV },
        { fetchImpl },
      ),
    )
    expect(response.status).toBe(200)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.ok).toBe(true)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
      'https://fibuflow.cloud',
    )
  })
})
