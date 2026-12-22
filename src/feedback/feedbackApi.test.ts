import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleFeedback } from '../../functions/lib/handleFeedback'
import { createMemoryRateLimitStore } from '../../functions/lib/rateLimit'
import {
  buildFeedbackEmailHtml,
  escapeHtml,
  normalizeFeedbackInput,
  validateFeedbackInput,
} from './rules'

const ENV = {
  RESEND_API_KEY: 're_test_key',
  FEEDBACK_TO_EMAIL: 'feedback@fibuflow.cloud',
  FEEDBACK_FROM_EMAIL: 'FibuFlow Feedback <noreply@fibuflow.cloud>',
  FEEDBACK_IP_SALT: 'test-salt',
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

function post(
  body: unknown,
  headers: Record<string, string> = {},
): Request {
  return new Request('https://fibuflow.cloud/api/feedback', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://fibuflow.cloud',
      'CF-Connecting-IP': '203.0.113.10',
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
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
    expect(normalizeFeedbackInput({ category: 'hack', message: 'lang genug hier' })).toBeNull()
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

describe('feedback Pages Function handler', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('sends a Resend email for a valid submission', async () => {
    const fetchImpl = vi.fn(async () => resendOk())
    const response = await handleFeedback(
      { request: post(validBody), env: ENV },
      {
        fetchImpl,
        rateLimitStore: createMemoryRateLimitStore(),
        nowIso: () => '2026-03-15T12:00:00.000Z',
      },
    )
    expect(response.status).toBe(200)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.ok).toBe(true)

    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const call = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    const [url, init] = call
    expect(url).toBe('https://api.resend.com/emails')
    expect(init.method).toBe('POST')
    const headers = init.headers as Record<string, string>
    expect(headers.Authorization).toBe('Bearer re_test_key')
    const payload = JSON.parse(String(init.body)) as Record<string, unknown>
    expect(payload.from).toBe('FibuFlow Feedback <noreply@fibuflow.cloud>')
    expect(payload.to).toEqual(['feedback@fibuflow.cloud'])
    expect(payload.reply_to).toBe('max@example.com')
    expect(payload.subject).toBe('[FibuFlow Feedback] Fehler melden')
    expect(String(payload.text)).toContain('Hier ist ein reproduzierbarer Fehler')
    expect(String(payload.html)).toContain('Hier ist ein reproduzierbarer Fehler')
    expect(String(payload.html)).toContain('2026-03-15T12:00:00.000Z')
  })

  it('omits reply_to when email is empty', async () => {
    const fetchImpl = vi.fn(async () => resendOk())
    await handleFeedback(
      {
        request: post({ ...validBody, email: '', name: '' }),
        env: ENV,
      },
      { fetchImpl, rateLimitStore: createMemoryRateLimitStore() },
    )
    const call = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    const payload = JSON.parse(String(call[1].body)) as Record<string, unknown>
    expect(payload.reply_to).toBeUndefined()
  })

  it('rejects honeypot spam with 400', async () => {
    const fetchImpl = vi.fn(async () => resendOk())
    const response = await handleFeedback(
      {
        request: post({ ...validBody, companyUrl: 'https://spam.example' }),
        env: ENV,
      },
      { fetchImpl, rateLimitStore: createMemoryRateLimitStore() },
    )
    expect(response.status).toBe(400)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.code).toBe('spam')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('rejects header injection in name', async () => {
    const fetchImpl = vi.fn(async () => resendOk())
    const response = await handleFeedback(
      {
        request: post({
          ...validBody,
          name: 'Max\r\nBcc: evil@example.com',
        }),
        env: ENV,
      },
      { fetchImpl, rateLimitStore: createMemoryRateLimitStore() },
    )
    expect(response.status).toBe(400)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.code).toBe('validation')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('rejects invalid category and short message', async () => {
    const fetchImpl = vi.fn(async () => resendOk())
    const badCategory = await handleFeedback(
      { request: post({ ...validBody, category: 'hack' }), env: ENV },
      { fetchImpl, rateLimitStore: createMemoryRateLimitStore() },
    )
    expect(badCategory.status).toBe(400)

    const short = await handleFeedback(
      { request: post({ ...validBody, message: 'kurz' }), env: ENV },
      { fetchImpl, rateLimitStore: createMemoryRateLimitStore() },
    )
    expect(short.status).toBe(400)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('rejects invalid optional email', async () => {
    const fetchImpl = vi.fn(async () => resendOk())
    const response = await handleFeedback(
      {
        request: post({ ...validBody, email: 'nope' }),
        env: ENV,
      },
      { fetchImpl, rateLimitStore: createMemoryRateLimitStore() },
    )
    expect(response.status).toBe(400)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.code).toBe('invalid_email')
  })

  it('returns 503 when RESEND_API_KEY is missing', async () => {
    const fetchImpl = vi.fn(async () => resendOk())
    const response = await handleFeedback(
      { request: post(validBody), env: { ...ENV, RESEND_API_KEY: '' } },
      { fetchImpl, rateLimitStore: createMemoryRateLimitStore() },
    )
    expect(response.status).toBe(503)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.code).toBe('missing_secrets')
    expect(String(json.error)).not.toMatch(/re_|secret|key/i)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('returns 502 when Resend fails', async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(JSON.stringify({ message: 'internal boom' }), {
          status: 500,
        }),
    )
    const response = await handleFeedback(
      { request: post(validBody), env: ENV },
      { fetchImpl, rateLimitStore: createMemoryRateLimitStore() },
    )
    expect(response.status).toBe(502)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.code).toBe('email_failed')
    expect(String(json.error)).not.toContain('internal boom')
  })

  it('returns 502 when Resend fetch throws', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error('network down')
    })
    const response = await handleFeedback(
      { request: post(validBody), env: ENV },
      { fetchImpl, rateLimitStore: createMemoryRateLimitStore() },
    )
    expect(response.status).toBe(502)
    const json = (await response.json()) as Record<string, unknown>
    expect(json.code).toBe('email_failed')
    expect(String(json.error)).not.toContain('network down')
  })

  it('rate-limits repeated submissions from the same IP', async () => {
    const fetchImpl = vi.fn(async () => resendOk())
    const store = createMemoryRateLimitStore()
    for (let i = 0; i < 5; i += 1) {
      const ok = await handleFeedback(
        { request: post(validBody), env: ENV },
        { fetchImpl, rateLimitStore: store },
      )
      expect(ok.status).toBe(200)
    }
    const blocked = await handleFeedback(
      { request: post(validBody), env: ENV },
      { fetchImpl, rateLimitStore: store },
    )
    expect(blocked.status).toBe(429)
    const json = (await blocked.json()) as Record<string, unknown>
    expect(json.code).toBe('rate_limited')
    expect(fetchImpl).toHaveBeenCalledTimes(5)
  })

  it('rejects non-JSON content type', async () => {
    const fetchImpl = vi.fn(async () => resendOk())
    const response = await handleFeedback(
      {
        request: post(validBody, { 'Content-Type': 'text/plain' }),
        env: ENV,
      },
      { fetchImpl, rateLimitStore: createMemoryRateLimitStore() },
    )
    expect(response.status).toBe(415)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('rejects disallowed Origin when APP_ORIGIN is set', async () => {
    const fetchImpl = vi.fn(async () => resendOk())
    const response = await handleFeedback(
      {
        request: post(validBody, { Origin: 'https://evil.example' }),
        env: ENV,
      },
      { fetchImpl, rateLimitStore: createMemoryRateLimitStore() },
    )
    expect(response.status).toBe(403)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('rejects oversized bodies', async () => {
    const fetchImpl = vi.fn(async () => resendOk())
    const huge = 'x'.repeat(40_000)
    const response = await handleFeedback(
      {
        request: post({ ...validBody, message: huge }),
        env: ENV,
      },
      { fetchImpl, rateLimitStore: createMemoryRateLimitStore() },
    )
    expect(response.status).toBe(400)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('uses default from/to when env overrides are absent', async () => {
    const fetchImpl = vi.fn(async () => resendOk())
    await handleFeedback(
      {
        request: post(validBody),
        env: { RESEND_API_KEY: 're_test_key', APP_ORIGIN: 'https://fibuflow.cloud' },
      },
      { fetchImpl, rateLimitStore: createMemoryRateLimitStore() },
    )
    const call = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    const payload = JSON.parse(String(call[1].body)) as Record<string, unknown>
    expect(payload.from).toBe('FibuFlow Feedback <noreply@fibuflow.cloud>')
    expect(payload.to).toEqual(['feedback@fibuflow.cloud'])
  })
})
