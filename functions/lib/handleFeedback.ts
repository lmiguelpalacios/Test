import {
  buildFeedbackEmailHtml,
  buildFeedbackEmailText,
  feedbackCategoryLabel,
  normalizeFeedbackInput,
  validateFeedbackInput,
} from '../../src/feedback/rules'
import type { FeedbackInput } from '../../src/feedback/types'
import { json } from './http'
import {
  defaultFeedbackRateLimitStore,
  type RateLimitStore,
} from './rateLimit'

export type FeedbackEnv = {
  RESEND_API_KEY?: string
  FEEDBACK_TO_EMAIL?: string
  FEEDBACK_FROM_EMAIL?: string
  /** Optional salt for IP hashing. Falls back to a fixed app label. */
  FEEDBACK_IP_SALT?: string
  APP_ORIGIN?: string
}

type SubmitBody = {
  category?: unknown
  message?: unknown
  name?: unknown
  email?: unknown
  pageContext?: unknown
  /** Honeypot — must be empty. */
  companyUrl?: string
}

export type FeedbackHandlerDeps = {
  fetchImpl?: typeof fetch
  rateLimitStore?: RateLimitStore
  nowIso?: () => string
}

const MAX_BODY_BYTES = 32_768
/** Match school-contact IP threshold: 5 submissions / 60 minutes. */
const IP_RATE_LIMIT = 5
const IP_RATE_WINDOW_MS = 60 * 60 * 1000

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

function clientIp(request: Request): string {
  const cf = request.headers.get('CF-Connecting-IP')?.trim()
  if (cf) return cf
  const xff = request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim()
  if (xff) return xff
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

async function readCappedJsonBody(
  request: Request,
): Promise<SubmitBody | null> {
  const contentLength = request.headers.get('Content-Length')
  if (contentLength) {
    const size = Number.parseInt(contentLength, 10)
    if (Number.isFinite(size) && size > MAX_BODY_BYTES) {
      return null
    }
  }

  let text: string
  try {
    text = await request.text()
  } catch {
    return null
  }
  if (text.length > MAX_BODY_BYTES) return null
  try {
    const parsed = JSON.parse(text) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null
    }
    return parsed as SubmitBody
  } catch {
    return null
  }
}

function germanError(
  code: string,
  error: string,
  status: number,
): Response {
  return json({ ok: false, code, error }, { status })
}

/** Extracted for Vitest — Cloudflare Pages Function entry wraps this. */
export async function handleFeedback(
  context: { request: Request; env: FeedbackEnv },
  deps: FeedbackHandlerDeps = {},
): Promise<Response> {
  const fetchImpl: typeof fetch =
    deps.fetchImpl ?? ((input, init) => fetch(input, init))
  const rateLimitStore = deps.rateLimitStore ?? defaultFeedbackRateLimitStore
  const nowIso = deps.nowIso ?? (() => new Date().toISOString())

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

  const apiKey = context.env.RESEND_API_KEY?.trim()
  if (!apiKey) {
    return germanError(
      'missing_secrets',
      'Feedback ist derzeit nicht verfügbar. Bitte später erneut versuchen.',
      503,
    )
  }

  const body = await readCappedJsonBody(context.request)
  if (!body) {
    return germanError(
      'invalid_json',
      'Ungültiger Request-Body.',
      400,
    )
  }

  // Honeypot — bots fill hidden companyUrl; humans leave it empty.
  if (typeof body.companyUrl === 'string' && body.companyUrl.trim() !== '') {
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
    context.env.FEEDBACK_IP_SALT?.trim() || 'fibuflow-feedback-v1'
  const ipHash = await hashSubmitterIp(clientIp(context.request), salt)
  if (!rateLimitStore.allow(`feedback:${ipHash}`, IP_RATE_LIMIT, IP_RATE_WINDOW_MS)) {
    return germanError(
      'rate_limited',
      'Zu viele Anfragen. Bitte später erneut versuchen.',
      429,
    )
  }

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

  let resendResponse: Response
  try {
    resendResponse = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })
  } catch {
    return germanError(
      'email_failed',
      'Feedback konnte nicht gesendet werden. Bitte später erneut versuchen.',
      502,
    )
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
