import {
  buildFeedbackEmailHtml,
  buildFeedbackEmailText,
  feedbackCategoryLabel,
  normalizeFeedbackInput,
  validateFeedbackInput,
} from '../../src/feedback/rules'
import type { FeedbackInput } from '../../src/feedback/types'
import { json } from './http'

export type FeedbackEnv = {
  RESEND_API_KEY?: string
  FEEDBACK_TO_EMAIL?: string
  FEEDBACK_FROM_EMAIL?: string
  SUPABASE_URL?: string
  SUPABASE_SERVICE_ROLE_KEY?: string
  /** Shared with school-contact. Falls back to a fixed app label if unset. */
  SCHOOL_CONTACT_IP_SALT?: string
  APP_ORIGIN?: string
}

type SubmitBody = {
  category?: unknown
  message?: unknown
  name?: unknown
  email?: unknown
  pageContext?: unknown
  /** Honeypot — must be empty string when present. */
  companyUrl?: unknown
}

export type FeedbackHandlerDeps = {
  fetchImpl?: typeof fetch
  nowIso?: () => string
  /** Override AbortController timeouts in tests (ms). */
  rpcTimeoutMs?: number
  resendTimeoutMs?: number
}

export const MAX_BODY_BYTES = 32_768
/** Match school-contact IP threshold: 5 submissions / 60 minutes. */
const IP_RATE_LIMIT = 5
const IP_RATE_WINDOW_SECONDS = 3600
const DEFAULT_RPC_TIMEOUT_MS = 8_000
const DEFAULT_RESEND_TIMEOUT_MS = 10_000

export type CappedBodyResult =
  | { ok: true; body: SubmitBody }
  | {
      ok: false
      reason: 'too_large' | 'invalid_json' | 'invalid_utf8' | 'empty'
    }

export async function hashSubmitterIp(
  ip: string,
  salt: string,
): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${ip.trim()}`)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * Only trust Cloudflare's connecting IP. Never fall back to spoofable
 * X-Forwarded-For — missing CF header → shared 'unknown' bucket.
 */
export function clientIp(request: Request): string {
  const cf = request.headers.get('CF-Connecting-IP')?.trim()
  if (cf) return cf
  return 'unknown'
}

function contentTypeIsJson(request: Request): boolean {
  const raw = request.headers.get('Content-Type')?.toLowerCase() ?? ''
  return raw.includes('application/json')
}

function originAllowed(request: Request, env: FeedbackEnv): boolean {
  const allowedOrigin = env.APP_ORIGIN?.trim().replace(/\/$/, '')
  if (!allowedOrigin) return true

  const origin = request.headers.get('Origin')?.trim()
  if (origin) {
    return origin.replace(/\/$/, '') === allowedOrigin
  }

  const referer = request.headers.get('Referer')?.trim()
  if (!referer) return true
  try {
    const refOrigin = new URL(referer).origin
    return refOrigin === allowedOrigin
  } catch {
    return false
  }
}

function missingSecrets(env: FeedbackEnv): string[] {
  const missing: string[] = []
  if (!env.RESEND_API_KEY?.trim()) missing.push('RESEND_API_KEY')
  if (!env.SUPABASE_URL?.trim()) missing.push('SUPABASE_URL')
  if (!env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    missing.push('SUPABASE_SERVICE_ROLE_KEY')
  }
  return missing
}

/**
 * Streaming UTF-8 byte-capped JSON reader.
 * Content-Length is a fast-path only; actual size is counted from chunks.
 */
export async function readCappedJsonBody(
  request: Request,
  maxBytes: number = MAX_BODY_BYTES,
): Promise<CappedBodyResult> {
  const contentLength = request.headers.get('Content-Length')
  if (contentLength) {
    const size = Number.parseInt(contentLength, 10)
    if (Number.isFinite(size) && size > maxBytes) {
      return { ok: false, reason: 'too_large' }
    }
  }

  if (request.body === null) {
    // Some runtimes buffer the body; fall back to arrayBuffer if available.
    try {
      const buffer = new Uint8Array(await request.arrayBuffer())
      if (buffer.byteLength === 0) return { ok: false, reason: 'empty' }
      if (buffer.byteLength > maxBytes) return { ok: false, reason: 'too_large' }
      return parseJsonBytes(buffer)
    } catch {
      return { ok: false, reason: 'empty' }
    }
  }

  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let totalBytes = 0

  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value || value.byteLength === 0) continue
      totalBytes += value.byteLength
      if (totalBytes > maxBytes) {
        await reader.cancel()
        return { ok: false, reason: 'too_large' }
      }
      chunks.push(value)
    }
  } catch {
    try {
      await reader.cancel()
    } catch {
      /* ignore */
    }
    return { ok: false, reason: 'invalid_json' }
  }

  if (totalBytes === 0) return { ok: false, reason: 'empty' }

  const merged = new Uint8Array(totalBytes)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return parseJsonBytes(merged)
}

function parseJsonBytes(bytes: Uint8Array): CappedBodyResult {
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return { ok: false, reason: 'invalid_utf8' }
  }
  try {
    const parsed = JSON.parse(text) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, reason: 'invalid_json' }
    }
    return { ok: true, body: parsed as SubmitBody }
  } catch {
    return { ok: false, reason: 'invalid_json' }
  }
}

function germanError(
  code: string,
  error: string,
  status: number,
  headers?: HeadersInit,
): Response {
  return json({ ok: false, code, error }, { status, headers })
}

function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const name = (err as { name?: string }).name
  return name === 'AbortError' || name === 'TimeoutError'
}

type RateLimitOutcome =
  | { kind: 'allowed' }
  | { kind: 'denied'; retryAfterSeconds: number }
  | { kind: 'unavailable' }

async function consumeFeedbackRateLimit(options: {
  supabaseUrl: string
  serviceRoleKey: string
  ipHash: string
  fetchImpl: typeof fetch
  timeoutMs: number
}): Promise<RateLimitOutcome> {
  const { fetchImpl } = options
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs)
  try {
    const response = await fetchImpl(
      `${options.supabaseUrl}/rest/v1/rpc/consume_feedback_rate_limit`,
      {
        method: 'POST',
        headers: {
          apikey: options.serviceRoleKey,
          Authorization: `Bearer ${options.serviceRoleKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({
          p_ip_hash: options.ipHash,
          p_window_seconds: IP_RATE_WINDOW_SECONDS,
          p_max_hits: IP_RATE_LIMIT,
        }),
        signal: controller.signal,
      },
    )
    if (!response.ok) return { kind: 'unavailable' }
    let payload: unknown
    try {
      payload = await response.json()
    } catch {
      return { kind: 'unavailable' }
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { kind: 'unavailable' }
    }
    const record = payload as Record<string, unknown>
    if (record.allowed === true) return { kind: 'allowed' }
    if (record.allowed === false) {
      const retryRaw = record.retry_after_seconds
      const retryAfterSeconds =
        typeof retryRaw === 'number' && Number.isFinite(retryRaw)
          ? Math.max(1, Math.floor(retryRaw))
          : 1
      return { kind: 'denied', retryAfterSeconds }
    }
    return { kind: 'unavailable' }
  } catch (err) {
    if (isAbortError(err)) return { kind: 'unavailable' }
    return { kind: 'unavailable' }
  } finally {
    clearTimeout(timer)
  }
}

function isHoneypotTriggered(companyUrl: unknown): boolean {
  if (companyUrl === undefined) return false
  if (typeof companyUrl !== 'string') return true
  return companyUrl.trim() !== ''
}

/** Extracted for Vitest — Cloudflare Pages Function entry wraps this. */
export async function handleFeedback(
  context: { request: Request; env: FeedbackEnv },
  deps: FeedbackHandlerDeps = {},
): Promise<Response> {
  const fetchImpl: typeof fetch =
    deps.fetchImpl ?? ((input, init) => fetch(input, init))
  const nowIso = deps.nowIso ?? (() => new Date().toISOString())
  const rpcTimeoutMs = deps.rpcTimeoutMs ?? DEFAULT_RPC_TIMEOUT_MS
  const resendTimeoutMs = deps.resendTimeoutMs ?? DEFAULT_RESEND_TIMEOUT_MS

  if (!contentTypeIsJson(context.request)) {
    return germanError(
      'invalid_content_type',
      'Ungültiger Content-Type.',
      415,
    )
  }

  if (!originAllowed(context.request, context.env)) {
    return germanError('forbidden_origin', 'Anfrage abgelehnt.', 403)
  }

  const missing = missingSecrets(context.env)
  if (missing.length > 0) {
    return germanError(
      'missing_secrets',
      'Feedback ist derzeit nicht verfügbar. Bitte später erneut versuchen.',
      503,
    )
  }

  const bodyResult = await readCappedJsonBody(context.request)
  if (!bodyResult.ok) {
    if (bodyResult.reason === 'too_large') {
      return germanError(
        'payload_too_large',
        'Anfrage ist zu groß.',
        413,
      )
    }
    return germanError('invalid_json', 'Ungültiger Request-Body.', 400)
  }
  const body = bodyResult.body

  // Honeypot — bots fill hidden companyUrl; humans leave it empty/absent.
  if (isHoneypotTriggered(body.companyUrl)) {
    return germanError('spam', 'Anfrage abgelehnt.', 400)
  }

  const input = normalizeFeedbackInput(body)
  if (!input) {
    return germanError('validation', 'Bitte Eingaben prüfen.', 400)
  }

  const validation = validateFeedbackInput(input)
  if (validation === 'invalid_email') {
    return germanError(
      'invalid_email',
      'Bitte eine gültige E-Mail-Adresse angeben.',
      400,
    )
  }
  if (validation === 'header_injection') {
    return germanError('validation', 'Bitte Eingaben prüfen.', 400)
  }
  if (validation) {
    return germanError('validation', 'Bitte Eingaben prüfen.', 400)
  }

  const salt =
    context.env.SCHOOL_CONTACT_IP_SALT?.trim() || 'fibuflow-school-contact-v1'
  const ipHash = await hashSubmitterIp(clientIp(context.request), salt)
  const supabaseUrl = context.env.SUPABASE_URL!.trim().replace(/\/$/, '')
  const serviceRoleKey = context.env.SUPABASE_SERVICE_ROLE_KEY!.trim()

  const rate = await consumeFeedbackRateLimit({
    supabaseUrl,
    serviceRoleKey,
    ipHash,
    fetchImpl,
    timeoutMs: rpcTimeoutMs,
  })
  if (rate.kind === 'unavailable') {
    return germanError(
      'rate_limit_unavailable',
      'Feedback ist derzeit nicht verfügbar. Bitte später erneut versuchen.',
      503,
    )
  }
  if (rate.kind === 'denied') {
    return germanError(
      'rate_limited',
      'Zu viele Anfragen. Bitte später erneut versuchen.',
      429,
      { 'Retry-After': String(rate.retryAfterSeconds) },
    )
  }

  const apiKey = context.env.RESEND_API_KEY!.trim()
  const from =
    context.env.FEEDBACK_FROM_EMAIL?.trim() ||
    'FibuFlow Feedback <noreply@fibuflow.cloud>'
  const to =
    context.env.FEEDBACK_TO_EMAIL?.trim() || 'feedback@fibuflow.cloud'
  const categoryLabel = feedbackCategoryLabel(input.category)
  const subject = `[FibuFlow Feedback] ${categoryLabel}`
  const timestampIso = nowIso()
  const text = buildFeedbackEmailText({ input, timestampIso })
  const html = buildFeedbackEmailHtml({ input, timestampIso })

  const payload: Record<string, unknown> = {
    from,
    to: [to],
    subject,
    text,
    html,
  }
  if (input.email) {
    payload.reply_to = input.email
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), resendTimeoutMs)
  let resendResponse: Response
  try {
    resendResponse = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
  } catch {
    clearTimeout(timer)
    return germanError(
      'email_failed',
      'Feedback konnte nicht gesendet werden. Bitte später erneut versuchen.',
      502,
    )
  } finally {
    clearTimeout(timer)
  }

  if (!resendResponse.ok) {
    return germanError(
      'email_failed',
      'Feedback konnte nicht gesendet werden. Bitte später erneut versuchen.',
      502,
    )
  }

  return json({ ok: true })
}

/** Exported for tests that need a typed FeedbackInput fixture. */
export type { FeedbackInput }
