import {
  normalizeSchoolContactInput,
  validateSchoolContactInput,
} from '../../src/schoolContact/rules'
import type { SchoolContactInput } from '../../src/schoolContact/types'
import { json, readJsonBody } from './http'

export type SchoolContactEnv = {
  SUPABASE_URL?: string
  SUPABASE_SERVICE_ROLE_KEY?: string
  /** Used to verify optional Bearer tokens via Auth `/user`. */
  SUPABASE_ANON_KEY?: string
  /** Optional salt for IP hashing. Falls back to a fixed app label (still hashed). */
  SCHOOL_CONTACT_IP_SALT?: string
}

type SubmitBody = SchoolContactInput & {
  /** Honeypot — must be empty. */
  companyUrl?: string
  /** Ignored if present — never trust client-supplied user ids. */
  userId?: string | null
}

export type SchoolContactHandlerDeps = {
  fetchImpl?: typeof fetch
}

function missingSecrets(env: SchoolContactEnv): string[] {
  const missing: string[] = []
  if (!env.SUPABASE_URL?.trim()) missing.push('SUPABASE_URL')
  if (!env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    missing.push('SUPABASE_SERVICE_ROLE_KEY')
  }
  return missing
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

function clientIp(request: Request): string {
  const cf = request.headers.get('CF-Connecting-IP')?.trim()
  if (cf) return cf
  const xff = request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim()
  if (xff) return xff
  return 'unknown'
}

function tooLong(input: SchoolContactInput): boolean {
  const checks: Array<[string | undefined, number]> = [
    [input.schoolName, 200],
    [input.schoolType, 120],
    [input.address, 500],
    [input.website, 300],
    [input.contactName, 160],
    [input.phone, 60],
    [input.email, 254],
    [input.itAdminName, 160],
    [input.itAdminEmail, 254],
    [input.itAdminPhone, 60],
    [input.message, 4000],
    [input.referrerNote, 300],
  ]
  return checks.some(([value, max]) => (value?.length ?? 0) > max)
}

/**
 * Derive submitted_by only from a verified Supabase Auth Bearer token.
 * Never trust body.userId. Invalid/expired tokens → null (anonymous).
 */
export async function resolveSubmittedBy(options: {
  request: Request
  supabaseUrl: string
  /** anon or service_role key for Auth `/user` apikey header */
  supabaseApiKey: string
  fetchImpl: typeof fetch
}): Promise<string | null> {
  const { fetchImpl } = options
  const header = options.request.headers.get('Authorization')
  if (!header?.startsWith('Bearer ')) return null
  const token = header.slice('Bearer '.length).trim()
  if (!token) return null

  try {
    const response = await fetchImpl(
      `${options.supabaseUrl}/auth/v1/user`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: options.supabaseApiKey,
        },
      },
    )
    if (!response.ok) return null
    const body = (await response.json()) as { id?: unknown }
    return typeof body.id === 'string' && body.id.trim() ? body.id.trim() : null
  } catch {
    return null
  }
}

async function callSubmitRpc(options: {
  supabaseUrl: string
  serviceRoleKey: string
  input: SchoolContactInput
  ipHash: string
  submittedBy: string | null
  fetchImpl: typeof fetch
}): Promise<{ status: number; body: Record<string, unknown> | null }> {
  const { fetchImpl } = options
  const response = await fetchImpl(
    `${options.supabaseUrl}/rest/v1/rpc/submit_school_contact`,
    {
      method: 'POST',
      headers: {
        apikey: options.serviceRoleKey,
        Authorization: `Bearer ${options.serviceRoleKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify({
        p_school_name: options.input.schoolName,
        p_school_type: options.input.schoolType,
        p_address: options.input.address,
        p_website: options.input.website ?? null,
        p_contact_name: options.input.contactName,
        p_phone: options.input.phone,
        p_email: options.input.email,
        p_it_admin_name: options.input.itAdminName ?? null,
        p_it_admin_email: options.input.itAdminEmail ?? null,
        p_it_admin_phone: options.input.itAdminPhone ?? null,
        p_estimated_users: options.input.estimatedUsers ?? null,
        p_message: options.input.message ?? null,
        p_referrer_note: options.input.referrerNote ?? null,
        p_submitter_ip_hash: options.ipHash,
        p_submitted_by: options.submittedBy,
      }),
    },
  )
  const text = await response.text()
  let body: Record<string, unknown> | null = null
  try {
    const parsed = text ? (JSON.parse(text) as unknown) : null
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      body = parsed as Record<string, unknown>
    }
  } catch {
    body = null
  }
  return { status: response.status, body }
}

/** Extracted for Vitest — Cloudflare Pages Function entry wraps this. */
export async function handleSchoolContact(
  context: { request: Request; env: SchoolContactEnv },
  deps: SchoolContactHandlerDeps = {},
): Promise<Response> {
  const fetchImpl: typeof fetch =
    deps.fetchImpl ?? ((input, init) => fetch(input, init))
  const missing = missingSecrets(context.env)
  if (missing.length > 0) {
    return json(
      {
        ok: false,
        code: 'missing_secrets',
        error: 'Schul-Kontakt ist nicht konfiguriert.',
      },
      { status: 503 },
    )
  }

  const body = await readJsonBody<SubmitBody>(context.request)
  if (!body || typeof body !== 'object') {
    return json(
      { ok: false, code: 'invalid_json', error: 'Ungültiger Request-Body.' },
      { status: 400 },
    )
  }

  // Honeypot — bots fill hidden companyUrl; humans leave it empty.
  if (typeof body.companyUrl === 'string' && body.companyUrl.trim() !== '') {
    return json(
      { ok: false, code: 'spam', error: 'Anfrage abgelehnt.' },
      { status: 400 },
    )
  }

  const input = normalizeSchoolContactInput(body)
  if (tooLong(input)) {
    return json(
      {
        ok: false,
        code: 'validation',
        error: 'Ein Feld ist zu lang.',
      },
      { status: 400 },
    )
  }

  const validation = validateSchoolContactInput(body)
  if (validation) {
    return json(
      {
        ok: false,
        code: validation,
        error: 'Bitte Eingaben prüfen.',
      },
      { status: 400 },
    )
  }

  const salt =
    context.env.SCHOOL_CONTACT_IP_SALT?.trim() || 'fibuflow-school-contact-v1'
  const ipHash = await hashSubmitterIp(clientIp(context.request), salt)

  const supabaseUrl = context.env.SUPABASE_URL!.trim().replace(/\/$/, '')
  const serviceRoleKey = context.env.SUPABASE_SERVICE_ROLE_KEY!.trim()
  // Prefer anon key for Auth user lookup; service_role also works as apikey.
  const authApiKey =
    context.env.SUPABASE_ANON_KEY?.trim() || serviceRoleKey

  // Never trust body.userId — only a verified Bearer session may set submitted_by.
  const submittedBy = await resolveSubmittedBy({
    request: context.request,
    supabaseUrl,
    supabaseApiKey: authApiKey,
    fetchImpl,
  })

  let rpcResult: { status: number; body: Record<string, unknown> | null }
  try {
    rpcResult = await callSubmitRpc({
      supabaseUrl,
      serviceRoleKey,
      input,
      ipHash,
      submittedBy,
      fetchImpl,
    })
  } catch {
    return json(
      {
        ok: false,
        code: 'rpc_unavailable',
        error: 'Anfrage konnte nicht gespeichert werden.',
      },
      { status: 503 },
    )
  }

  const payload = rpcResult.body
  if (!payload || typeof payload !== 'object') {
    return json(
      {
        ok: false,
        code: 'rpc_unavailable',
        error: 'Anfrage konnte nicht gespeichert werden.',
      },
      { status: 503 },
    )
  }

  if (payload.ok === true && typeof payload.id === 'string') {
    // referral_prize_id is set by submit_school_contact when Empfehler is present
    // (and not a blocked self-referral). Optional — never invented client-side.
    const referralPrizeId =
      typeof payload.referral_prize_id === 'string'
        ? payload.referral_prize_id
        : null
    return json({
      ok: true,
      id: payload.id,
      status: typeof payload.status === 'string' ? payload.status : 'neu',
      ...(referralPrizeId ? { referralPrizeId } : {}),
    })
  }

  const reason = typeof payload.reason === 'string' ? payload.reason : 'insert_failed'
  if (reason === 'rate_limited') {
    return json(
      {
        ok: false,
        code: 'rate_limited',
        error: 'Zu viele Anfragen. Bitte später erneut versuchen.',
      },
      { status: 429 },
    )
  }

  if (
    reason === 'validation' ||
    reason === 'invalid_email' ||
    reason === 'invalid_it_admin_email' ||
    reason === 'invalid_users'
  ) {
    return json(
      { ok: false, code: reason, error: 'Bitte Eingaben prüfen.' },
      { status: 400 },
    )
  }

  return json(
    {
      ok: false,
      code: reason,
      error: 'Anfrage konnte nicht gespeichert werden.',
    },
    { status: rpcResult.status >= 500 ? 503 : 400 },
  )
}
