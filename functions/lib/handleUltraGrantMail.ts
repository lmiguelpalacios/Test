import { json } from './http'
import {
  buildUltraGrantMailHtml,
  buildUltraGrantMailText,
  ULTRA_GRANT_MAIL_FROM,
  ULTRA_GRANT_MAIL_SUBJECT,
} from '../../src/ultraGrantNotice/copy'

export type UltraGrantMailEnv = {
  RESEND_API_KEY?: string
  SUPABASE_URL?: string
  SUPABASE_ANON_KEY?: string
  SUPABASE_SERVICE_ROLE_KEY?: string
  APP_ORIGIN?: string
}

export type UltraGrantMailHandlerDeps = {
  fetchImpl?: typeof fetch
  resendTimeoutMs?: number
  rpcTimeoutMs?: number
  sleep?: (ms: number) => Promise<void>
}

/** Server-fixed batch. The client cannot raise this. */
export const ULTRA_GRANT_MAIL_BATCH_SIZE = 5
/** Stay under Cloudflare Free's 50 subrequests per invocation. */
export const ULTRA_GRANT_MAIL_SUBREQUEST_BUDGET = 48
const RESEND_MAX_ATTEMPTS = 2
const RESEND_RETRY_WAIT_MS = 1_000

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const DEFAULT_RPC_TIMEOUT_MS = 8_000
const DEFAULT_RESEND_TIMEOUT_MS = 10_000
const MAX_BODY_BYTES = 16_384
const MAX_EXCLUDE_IDS = 200

type MailBody = {
  userId?: unknown
  groupId?: unknown
  excludeIds?: unknown
}

type SubrequestBudget = {
  used: number
  limit: number
}

function germanError(code: string, error: string, status: number): Response {
  return json({ ok: false, code, error }, { status })
}

function missingSecrets(env: UltraGrantMailEnv): string[] {
  const missing: string[] = []
  if (!env.RESEND_API_KEY?.trim()) missing.push('RESEND_API_KEY')
  if (!env.SUPABASE_URL?.trim()) missing.push('SUPABASE_URL')
  if (!env.SUPABASE_ANON_KEY?.trim()) missing.push('SUPABASE_ANON_KEY')
  if (!env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    missing.push('SUPABASE_SERVICE_ROLE_KEY')
  }
  return missing
}

function parseUuid(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const raw = value.trim().toLowerCase()
  if (!UUID_RE.test(raw)) return null
  return raw
}

function originAllowed(request: Request, env: UltraGrantMailEnv): boolean {
  const allowedOrigin = env.APP_ORIGIN?.trim().replace(/\/$/, '')
  if (!allowedOrigin) return true
  const origin = request.headers.get('Origin')?.trim()
  if (origin) return origin.replace(/\/$/, '') === allowedOrigin
  const referer = request.headers.get('Referer')?.trim()
  if (!referer) return true
  try {
    return new URL(referer).origin === allowedOrigin
  } catch {
    return false
  }
}

async function readSmallJson(request: Request): Promise<MailBody | null> {
  const contentType = request.headers.get('Content-Type')?.toLowerCase() ?? ''
  if (!contentType.includes('application/json')) return null
  try {
    const buffer = new Uint8Array(await request.arrayBuffer())
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_BODY_BYTES) return null
    const parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer)) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    return parsed as MailBody
  } catch {
    return null
  }
}

function takeSubrequest(budget: SubrequestBudget): boolean {
  if (budget.used >= budget.limit) return false
  budget.used += 1
  return true
}

async function requireCaller(options: {
  request: Request
  supabaseUrl: string
  supabaseAnonKey: string
  fetchImpl: typeof fetch
  timeoutMs: number
  budget: SubrequestBudget
}): Promise<{ id: string } | Response> {
  const header = options.request.headers.get('Authorization')
  if (!header?.startsWith('Bearer ')) {
    return germanError('missing_bearer', 'Anmeldung erforderlich.', 401)
  }
  const token = header.slice('Bearer '.length).trim()
  if (!token) {
    return germanError('missing_bearer', 'Anmeldung erforderlich.', 401)
  }

  if (!takeSubrequest(options.budget)) {
    return germanError(
      'subrequest_budget',
      'E-Mail-Versand ist derzeit nicht verfügbar.',
      503,
    )
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs)
  try {
    const response = await options.fetchImpl(
      `${options.supabaseUrl}/auth/v1/user`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: options.supabaseAnonKey,
        },
        signal: controller.signal,
      },
    )
    if (!response.ok) {
      return germanError(
        'invalid_token',
        'Sitzung ungültig oder abgelaufen.',
        401,
      )
    }
    const body = (await response.json()) as { id?: string }
    if (!body.id) {
      return germanError(
        'invalid_token',
        'Sitzung ungültig oder abgelaufen.',
        401,
      )
    }
    return { id: body.id }
  } catch {
    return germanError(
      'invalid_token',
      'Sitzung ungültig oder abgelaufen.',
      401,
    )
  } finally {
    clearTimeout(timer)
  }
}

async function restJson(options: {
  fetchImpl: typeof fetch
  url: string
  serviceRoleKey: string
  timeoutMs: number
  budget: SubrequestBudget
  init?: RequestInit
}): Promise<{ ok: boolean; status: number; body: unknown }> {
  if (!takeSubrequest(options.budget)) {
    return { ok: false, status: 0, body: null }
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs)
  try {
    const headers = new Headers(options.init?.headers)
    headers.set('apikey', options.serviceRoleKey)
    headers.set('Authorization', `Bearer ${options.serviceRoleKey}`)
    headers.set('Content-Type', 'application/json')
    const response = await options.fetchImpl(options.url, {
      ...options.init,
      headers,
      signal: controller.signal,
    })
    const text = await response.text()
    let body: unknown = null
    try {
      body = text ? JSON.parse(text) : null
    } catch {
      body = null
    }
    return { ok: response.ok, status: response.status, body }
  } catch {
    return { ok: false, status: 0, body: null }
  } finally {
    clearTimeout(timer)
  }
}

async function rpc(
  options: {
    fetchImpl: typeof fetch
    supabaseUrl: string
    serviceRoleKey: string
    timeoutMs: number
    budget: SubrequestBudget
  },
  fn: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown> | null> {
  const result = await restJson({
    fetchImpl: options.fetchImpl,
    url: `${options.supabaseUrl}/rest/v1/rpc/${fn}`,
    serviceRoleKey: options.serviceRoleKey,
    timeoutMs: options.timeoutMs,
    budget: options.budget,
    init: {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(args),
    },
  })
  if (!result.ok || !result.body || typeof result.body !== 'object' || Array.isArray(result.body)) {
    return null
  }
  return result.body as Record<string, unknown>
}

async function isPlatformAdmin(options: {
  fetchImpl: typeof fetch
  supabaseUrl: string
  serviceRoleKey: string
  timeoutMs: number
  budget: SubrequestBudget
  userId: string
}): Promise<boolean | null> {
  const result = await restJson({
    fetchImpl: options.fetchImpl,
    url: `${options.supabaseUrl}/rest/v1/platform_admins?user_id=eq.${encodeURIComponent(options.userId)}&select=user_id`,
    serviceRoleKey: options.serviceRoleKey,
    timeoutMs: options.timeoutMs,
    budget: options.budget,
    init: { method: 'GET' },
  })
  if (!result.ok || !Array.isArray(result.body)) return null
  return result.body.length > 0
}

type OpenMailBatch = {
  ids: string[]
  remaining: number
  inFlight: number
}

async function listOpenMails(options: {
  fetchImpl: typeof fetch
  supabaseUrl: string
  serviceRoleKey: string
  timeoutMs: number
  budget: SubrequestBudget
  userId: string | null
  groupId: string | null
  excludeIds: string[]
}): Promise<OpenMailBatch | null> {
  const listed = await rpc(
    {
      fetchImpl: options.fetchImpl,
      supabaseUrl: options.supabaseUrl,
      serviceRoleKey: options.serviceRoleKey,
      timeoutMs: options.timeoutMs,
      budget: options.budget,
    },
    'list_open_ultra_grant_mails',
    {
      p_user_id: options.userId,
      p_group_id: options.groupId,
      p_exclude: options.excludeIds,
    },
  )
  if (!listed || listed.ok !== true || !Array.isArray(listed.ids)) return null
  if (typeof listed.in_flight !== 'number' || !Number.isFinite(listed.in_flight)) {
    return null
  }
  const ids: string[] = []
  for (const item of listed.ids) {
    if (typeof item === 'string' && UUID_RE.test(item)) ids.push(item.toLowerCase())
  }
  const remaining =
    typeof listed.remaining === 'number' && Number.isFinite(listed.remaining)
      ? Math.max(0, Math.floor(listed.remaining))
      : ids.length
  return {
    ids: ids.slice(0, ULTRA_GRANT_MAIL_BATCH_SIZE),
    remaining,
    inFlight: Math.max(0, Math.floor(listed.in_flight)),
  }
}

function retryWaitMs(response: Response): number {
  const raw = response.headers.get('Retry-After')
  if (!raw) return RESEND_RETRY_WAIT_MS
  const seconds = Number(raw)
  if (!Number.isFinite(seconds) || seconds < 0) return RESEND_RETRY_WAIT_MS
  return Math.min(Math.max(seconds * 1000, 0), RESEND_RETRY_WAIT_MS)
}

async function sendResendMail(options: {
  fetchImpl: typeof fetch
  apiKey: string
  to: string
  endsAt: string
  idempotencyKey: string
  timeoutMs: number
  budget: SubrequestBudget
  sleep: (ms: number) => Promise<void>
}): Promise<'sent' | 'failed' | 'rate_limited'> {
  for (let attempt = 1; attempt <= RESEND_MAX_ATTEMPTS; attempt += 1) {
    if (!takeSubrequest(options.budget)) return 'failed'
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), options.timeoutMs)
    try {
      const response = await options.fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${options.apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': options.idempotencyKey,
        },
        body: JSON.stringify({
          from: ULTRA_GRANT_MAIL_FROM,
          to: [options.to],
          subject: ULTRA_GRANT_MAIL_SUBJECT,
          text: buildUltraGrantMailText(options.endsAt),
          html: buildUltraGrantMailHtml(options.endsAt),
        }),
        signal: controller.signal,
      })
      if (response.ok) return 'sent'
      if (response.status === 429 && attempt < RESEND_MAX_ATTEMPTS) {
        await options.sleep(retryWaitMs(response))
        continue
      }
      if (response.status === 429) return 'rate_limited'
      return 'failed'
    } catch {
      return 'failed'
    } finally {
      clearTimeout(timer)
    }
  }
  return 'rate_limited'
}

function mailResult(options: {
  sent: number
  skipped: number
  failed: number
  remaining: number
  inFlight: number
  attemptedIds: string[]
  status?: number
}): Response {
  const ok =
    options.failed === 0 &&
    options.inFlight === 0 &&
    (options.status ?? 200) < 400
  return json({
    ok,
    sent: options.sent,
    skipped: options.skipped,
    failed: options.failed,
    remaining: options.remaining,
    inFlight: options.inFlight,
    attemptedIds: options.attemptedIds,
  }, { status: options.status ?? (options.failed === 0 ? 200 : 502) })
}

export async function handleUltraGrantMail(
  context: { request: Request; env: UltraGrantMailEnv },
  deps: UltraGrantMailHandlerDeps = {},
): Promise<Response> {
  const fetchImpl: typeof fetch =
    deps.fetchImpl ?? ((input, init) => fetch(input, init))
  const rpcTimeoutMs = deps.rpcTimeoutMs ?? DEFAULT_RPC_TIMEOUT_MS
  const resendTimeoutMs = deps.resendTimeoutMs ?? DEFAULT_RESEND_TIMEOUT_MS
  const sleep =
    deps.sleep ??
    ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)))
  const budget: SubrequestBudget = {
    used: 0,
    limit: ULTRA_GRANT_MAIL_SUBREQUEST_BUDGET,
  }

  if (!originAllowed(context.request, context.env)) {
    return germanError('forbidden_origin', 'Anfrage abgelehnt.', 403)
  }

  const missing = missingSecrets(context.env)
  if (missing.length > 0) {
    return germanError(
      'missing_secrets',
      'E-Mail-Versand ist derzeit nicht verfügbar.',
      503,
    )
  }

  const supabaseUrl = context.env.SUPABASE_URL!.trim().replace(/\/$/, '')
  const supabaseAnonKey = context.env.SUPABASE_ANON_KEY!.trim()
  const serviceRoleKey = context.env.SUPABASE_SERVICE_ROLE_KEY!.trim()
  const apiKey = context.env.RESEND_API_KEY!.trim()

  const user = await requireCaller({
    request: context.request,
    supabaseUrl,
    supabaseAnonKey,
    fetchImpl,
    timeoutMs: rpcTimeoutMs,
    budget,
  })
  if (user instanceof Response) return user

  const admin = await isPlatformAdmin({
    fetchImpl,
    supabaseUrl,
    serviceRoleKey,
    timeoutMs: rpcTimeoutMs,
    budget,
    userId: user.id,
  })
  if (admin === null) {
    return germanError(
      'admin_check_unavailable',
      'E-Mail-Versand ist derzeit nicht verfügbar.',
      503,
    )
  }
  if (!admin) {
    return germanError('forbidden', 'Nur für Plattform-Admins.', 403)
  }

  const body = await readSmallJson(context.request)
  if (!body) {
    return germanError('invalid_json', 'Ungültiger Request-Body.', 400)
  }

  const extraKeys = Object.keys(body).filter(
    (key) => key !== 'userId' && key !== 'groupId' && key !== 'excludeIds',
  )
  if (extraKeys.length > 0) {
    return germanError('invalid_args', 'Eingabe ungültig.', 400)
  }

  const userId = body.userId === undefined ? null : parseUuid(body.userId)
  const groupId = body.groupId === undefined ? null : parseUuid(body.groupId)
  if (body.userId !== undefined && !userId) {
    return germanError('invalid_args', 'Eingabe ungültig.', 400)
  }
  if (body.groupId !== undefined && !groupId) {
    return germanError('invalid_args', 'Eingabe ungültig.', 400)
  }
  if (!userId && !groupId) {
    return germanError('invalid_args', 'Eingabe ungültig.', 400)
  }

  const excludeIds: string[] = []
  if (body.excludeIds !== undefined) {
    if (!Array.isArray(body.excludeIds) || body.excludeIds.length > MAX_EXCLUDE_IDS) {
      return germanError('invalid_args', 'Eingabe ungültig.', 400)
    }
    for (const item of body.excludeIds) {
      const id = parseUuid(item)
      if (!id) return germanError('invalid_args', 'Eingabe ungültig.', 400)
      excludeIds.push(id)
    }
  }

  const rpcOptions = {
    fetchImpl,
    supabaseUrl,
    serviceRoleKey,
    timeoutMs: rpcTimeoutMs,
    budget,
  }

  const open = await listOpenMails({
    ...rpcOptions,
    userId,
    groupId,
    excludeIds,
  })
  if (!open) {
    return germanError(
      'lookup_unavailable',
      'E-Mail-Versand ist derzeit nicht verfügbar.',
      503,
    )
  }

  let sent = 0
  let skipped = 0
  let failed = 0
  const attemptedIds: string[] = []

  for (const entitlementId of open.ids) {
    // Worst case for one recipient: claim, begin, two Resend attempts, release.
    if (budget.used + 5 > budget.limit) break

    attemptedIds.push(entitlementId)
    const claimed = await rpc(rpcOptions, 'claim_ultra_grant_mail', {
      p_entitlement_id: entitlementId,
    })
    if (!claimed) {
      failed += 1
      continue
    }
    const reason = typeof claimed.reason === 'string' ? claimed.reason : ''
    if (
      claimed.ok !== true &&
      (reason === 'already_sent' ||
        reason === 'in_flight' ||
        reason === 'skipped_legacy' ||
        reason === 'not_active')
    ) {
      skipped += 1
      continue
    }
    if (claimed.ok !== true) {
      failed += 1
      continue
    }

    const startsAt =
      typeof claimed.grant_starts_at === 'string' ? claimed.grant_starts_at : ''
    if (!startsAt) {
      failed += 1
      continue
    }

    // Last check is atomic. No DB lock is held across the Resend HTTP call.
    // If revoke happens only after this transition to sending, the mail counts
    // as already sent.
    const begun = await rpc(rpcOptions, 'begin_ultra_grant_mail_send', {
      p_entitlement_id: entitlementId,
      p_grant_starts_at: startsAt,
    })
    const endsAt = typeof begun?.ends_at === 'string' ? begun.ends_at : ''
    const recipient = typeof begun?.email === 'string' ? begun.email.trim() : ''
    if (!begun || begun.ok !== true || !endsAt || !recipient) {
      await rpc(rpcOptions, 'release_ultra_grant_mail', {
        p_entitlement_id: entitlementId,
        p_grant_starts_at: startsAt,
      })
      if (!begun || begun.active !== true || begun.reason === 'not_active' || begun.reason === 'stale_unlock') {
        skipped += 1
      } else {
        failed += 1
      }
      continue
    }

    const mailed = await sendResendMail({
      fetchImpl,
      apiKey,
      to: recipient,
      endsAt,
      idempotencyKey: `ultra-grant-mail:${entitlementId}:${startsAt}`,
      timeoutMs: resendTimeoutMs,
      budget,
      sleep,
    })
    if (mailed !== 'sent') {
      await rpc(rpcOptions, 'release_ultra_grant_mail', {
        p_entitlement_id: entitlementId,
        p_grant_starts_at: startsAt,
      })
      failed += 1
      if (mailed === 'rate_limited') {
        const afterLimit = await listOpenMails({
          ...rpcOptions,
          userId,
          groupId,
          excludeIds: [...excludeIds, ...attemptedIds],
        })
        if (!afterLimit) {
          return germanError(
            'lookup_unavailable',
            'E-Mail-Versand ist derzeit nicht verfügbar.',
            503,
          )
        }
        return mailResult({
          sent,
          skipped,
          failed,
          remaining: afterLimit.remaining,
          inFlight: afterLimit.inFlight,
          attemptedIds,
          status: 429,
        })
      }
      continue
    }

    const completed = await rpc(rpcOptions, 'complete_ultra_grant_mail', {
      p_entitlement_id: entitlementId,
      p_grant_starts_at: startsAt,
    })
    if (!completed || completed.ok !== true) {
      // Mail left Resend; retry with the same Idempotency-Key is safe.
      failed += 1
      continue
    }
    sent += 1
  }

  const after = await listOpenMails({
    ...rpcOptions,
    userId,
    groupId,
    excludeIds: [...excludeIds, ...attemptedIds],
  })
  if (!after) {
    return germanError(
      'lookup_unavailable',
      'E-Mail-Versand ist derzeit nicht verfügbar.',
      503,
    )
  }

  return mailResult({
    sent,
    skipped,
    failed,
    remaining: after.remaining,
    inFlight: after.inFlight,
    attemptedIds,
  })
}
