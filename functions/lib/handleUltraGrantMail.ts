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
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const DEFAULT_RPC_TIMEOUT_MS = 8_000
const DEFAULT_RESEND_TIMEOUT_MS = 10_000
const MAX_BODY_BYTES = 4_096

type MailBody = {
  userId?: unknown
  groupId?: unknown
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

async function requireCaller(options: {
  request: Request
  supabaseUrl: string
  supabaseAnonKey: string
  fetchImpl: typeof fetch
  timeoutMs: number
}): Promise<{ id: string } | Response> {
  const header = options.request.headers.get('Authorization')
  if (!header?.startsWith('Bearer ')) {
    return germanError('missing_bearer', 'Anmeldung erforderlich.', 401)
  }
  const token = header.slice('Bearer '.length).trim()
  if (!token) {
    return germanError('missing_bearer', 'Anmeldung erforderlich.', 401)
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
  init?: RequestInit
}): Promise<{ ok: boolean; status: number; body: unknown }> {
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
  },
  fn: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown> | null> {
  const result = await restJson({
    fetchImpl: options.fetchImpl,
    url: `${options.supabaseUrl}/rest/v1/rpc/${fn}`,
    serviceRoleKey: options.serviceRoleKey,
    timeoutMs: options.timeoutMs,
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
  userId: string
}): Promise<boolean | null> {
  const result = await restJson({
    fetchImpl: options.fetchImpl,
    url: `${options.supabaseUrl}/rest/v1/platform_admins?user_id=eq.${encodeURIComponent(options.userId)}&select=user_id`,
    serviceRoleKey: options.serviceRoleKey,
    timeoutMs: options.timeoutMs,
    init: { method: 'GET' },
  })
  if (!result.ok || !Array.isArray(result.body)) return null
  return result.body.length > 0
}

type EntitlementRow = {
  id: string
  user_id: string
  starts_at: string
  ends_at: string | null
  source: string
  source_ref: string | null
  revoked_at: string | null
}

async function listTargetGrants(options: {
  fetchImpl: typeof fetch
  supabaseUrl: string
  serviceRoleKey: string
  timeoutMs: number
  userId: string | null
  groupId: string | null
}): Promise<EntitlementRow[] | null> {
  const filters = [
    'plan_id=eq.ultra',
    'revoked_at=is.null',
    'select=id,user_id,starts_at,ends_at,source,source_ref,revoked_at',
  ]
  if (options.groupId && options.userId) {
    filters.push('source=eq.test_group')
    filters.push(`source_ref=eq.${encodeURIComponent(options.groupId)}`)
    filters.push(`user_id=eq.${encodeURIComponent(options.userId)}`)
  } else if (options.groupId) {
    filters.push('source=eq.test_group')
    filters.push(`source_ref=eq.${encodeURIComponent(options.groupId)}`)
  } else if (options.userId) {
    filters.push('source=eq.admin_grant')
    filters.push(`user_id=eq.${encodeURIComponent(options.userId)}`)
  } else {
    return []
  }

  const result = await restJson({
    fetchImpl: options.fetchImpl,
    url: `${options.supabaseUrl}/rest/v1/user_entitlements?${filters.join('&')}`,
    serviceRoleKey: options.serviceRoleKey,
    timeoutMs: options.timeoutMs,
    init: { method: 'GET' },
  })
  if (!result.ok || !Array.isArray(result.body)) return null
  const rows: EntitlementRow[] = []
  for (const item of result.body) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    if (typeof row.id !== 'string' || typeof row.user_id !== 'string') continue
    if (typeof row.starts_at !== 'string') continue
    rows.push({
      id: row.id,
      user_id: row.user_id,
      starts_at: row.starts_at,
      ends_at: typeof row.ends_at === 'string' ? row.ends_at : null,
      source: typeof row.source === 'string' ? row.source : '',
      source_ref: typeof row.source_ref === 'string' ? row.source_ref : null,
      revoked_at: typeof row.revoked_at === 'string' ? row.revoked_at : null,
    })
  }
  return rows
}

function grantIsCurrentlyActive(row: EntitlementRow, nowMs: number): boolean {
  if (row.revoked_at) return false
  const starts = Date.parse(row.starts_at)
  if (Number.isNaN(starts) || starts > nowMs) return false
  if (!row.ends_at) return true
  const ends = Date.parse(row.ends_at)
  if (Number.isNaN(ends)) return false
  return ends > nowMs
}

async function sendResendMail(options: {
  fetchImpl: typeof fetch
  apiKey: string
  to: string
  endsAt: string
  idempotencyKey: string
  timeoutMs: number
}): Promise<boolean> {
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
    return response.ok
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

export async function handleUltraGrantMail(
  context: { request: Request; env: UltraGrantMailEnv },
  deps: UltraGrantMailHandlerDeps = {},
): Promise<Response> {
  const fetchImpl: typeof fetch =
    deps.fetchImpl ?? ((input, init) => fetch(input, init))
  const rpcTimeoutMs = deps.rpcTimeoutMs ?? DEFAULT_RPC_TIMEOUT_MS
  const resendTimeoutMs = deps.resendTimeoutMs ?? DEFAULT_RESEND_TIMEOUT_MS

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
  })
  if (user instanceof Response) return user

  const admin = await isPlatformAdmin({
    fetchImpl,
    supabaseUrl,
    serviceRoleKey,
    timeoutMs: rpcTimeoutMs,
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
    (key) => key !== 'userId' && key !== 'groupId',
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

  const grants = await listTargetGrants({
    fetchImpl,
    supabaseUrl,
    serviceRoleKey,
    timeoutMs: rpcTimeoutMs,
    userId,
    groupId,
  })
  if (!grants) {
    return germanError(
      'lookup_unavailable',
      'E-Mail-Versand ist derzeit nicht verfügbar.',
      503,
    )
  }

  const nowMs = Date.now()
  const active = grants.filter((row) => grantIsCurrentlyActive(row, nowMs))
  if (active.length === 0) {
    return germanError('not_found', 'Keine aktive Ultra-Freischaltung gefunden.', 404)
  }

  let sent = 0
  let skipped = 0
  let failed = 0

  for (const grant of active) {
    const claimed = await rpc(
      {
        fetchImpl,
        supabaseUrl,
        serviceRoleKey,
        timeoutMs: rpcTimeoutMs,
      },
      'claim_ultra_grant_mail',
      { p_entitlement_id: grant.id },
    )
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

    const entitlementId =
      typeof claimed.entitlement_id === 'string' ? claimed.entitlement_id : grant.id
    const startsAt =
      typeof claimed.grant_starts_at === 'string'
        ? claimed.grant_starts_at
        : grant.starts_at
    const endsAt =
      typeof claimed.ends_at === 'string' ? claimed.ends_at : grant.ends_at
    const recipient = typeof claimed.email === 'string' ? claimed.email.trim() : ''

    const peek = await rpc(
      {
        fetchImpl,
        supabaseUrl,
        serviceRoleKey,
        timeoutMs: rpcTimeoutMs,
      },
      'peek_ultra_grant_mail_active',
      {
        p_entitlement_id: entitlementId,
        p_grant_starts_at: startsAt,
      },
    )
    if (!peek || peek.active !== true || !endsAt || !recipient) {
      await rpc(
        {
          fetchImpl,
          supabaseUrl,
          serviceRoleKey,
          timeoutMs: rpcTimeoutMs,
        },
        'release_ultra_grant_mail',
        {
          p_entitlement_id: entitlementId,
          p_grant_starts_at: startsAt,
        },
      )
      if (!peek || peek.active !== true) {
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
    })
    if (!mailed) {
      await rpc(
        {
          fetchImpl,
          supabaseUrl,
          serviceRoleKey,
          timeoutMs: rpcTimeoutMs,
        },
        'release_ultra_grant_mail',
        {
          p_entitlement_id: entitlementId,
          p_grant_starts_at: startsAt,
        },
      )
      failed += 1
      continue
    }

    const completed = await rpc(
      {
        fetchImpl,
        supabaseUrl,
        serviceRoleKey,
        timeoutMs: rpcTimeoutMs,
      },
      'complete_ultra_grant_mail',
      {
        p_entitlement_id: entitlementId,
        p_grant_starts_at: startsAt,
      },
    )
    if (!completed || completed.ok !== true) {
      // Mail left Resend; retry with the same Idempotency-Key is safe.
      failed += 1
      continue
    }
    sent += 1
  }

  return json({
    ok: failed === 0,
    sent,
    skipped,
    failed,
  }, { status: failed === 0 ? 200 : 502 })
}
