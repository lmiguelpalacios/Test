import { getSupabaseClient } from '../supabase/client'
import type { DataBackendMode } from '../supabase/env'
import {
  markDemoUltraNoticeSeen,
  readDemoPendingUltraNotice,
} from './localStore'
import type { UltraNoticeUnlock } from './resolve'

export type { UltraNoticeUnlock }

export type PendingUltraNotice =
  | {
      ok: true
      show: boolean
      endsAt: string | null
      unlocks: UltraNoticeUnlock[]
    }
  | { ok: false }

function parseUnlocks(value: unknown): UltraNoticeUnlock[] {
  if (!Array.isArray(value)) return []
  const unlocks: UltraNoticeUnlock[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const entitlementId =
      typeof row.entitlement_id === 'string'
        ? row.entitlement_id
        : typeof row.entitlementId === 'string'
          ? row.entitlementId
          : null
    const grantStartsAt =
      typeof row.grant_starts_at === 'string'
        ? row.grant_starts_at
        : typeof row.grantStartsAt === 'string'
          ? row.grantStartsAt
          : null
    if (!entitlementId || !grantStartsAt) continue
    unlocks.push({ entitlementId, grantStartsAt })
  }
  return unlocks
}

export async function loadPendingUltraNotice(options: {
  mode: DataBackendMode
}): Promise<PendingUltraNotice> {
  if (options.mode === 'local') {
    try {
      const pending = readDemoPendingUltraNotice()
      return {
        ok: true,
        show: Boolean(pending),
        endsAt: pending?.endsAt ?? null,
        unlocks: pending?.unlocks ?? [],
      }
    } catch {
      return { ok: false }
    }
  }

  const client = getSupabaseClient()
  if (!client) return { ok: false }
  try {
    const { data, error } = await client.rpc('get_pending_ultra_grant_notice')
    if (error || !data || typeof data !== 'object') return { ok: false }
    const payload = data as Record<string, unknown>
    return {
      ok: true,
      show: payload.show === true,
      endsAt: typeof payload.ends_at === 'string' ? payload.ends_at : null,
      unlocks: parseUnlocks(payload.unlocks),
    }
  } catch {
    return { ok: false }
  }
}

export async function markPendingUltraNoticeSeen(options: {
  mode: DataBackendMode
  unlocks: UltraNoticeUnlock[]
}): Promise<boolean> {
  if (options.mode === 'local') {
    try {
      markDemoUltraNoticeSeen(options.unlocks)
      return true
    } catch {
      return false
    }
  }

  const client = getSupabaseClient()
  if (!client) return false
  try {
    const { error } = await client.rpc('mark_ultra_grant_notices_seen', {
      p_unlocks: options.unlocks.map((unlock) => ({
        entitlement_id: unlock.entitlementId,
        grant_starts_at: unlock.grantStartsAt,
      })),
    })
    return !error
  } catch {
    return false
  }
}

export type UltraGrantMailRequest =
  | { userId: string; groupId?: undefined }
  | { groupId: string; userId?: string }

export type UltraGrantMailResult =
  | { ok: true; sent: number; skipped: number; failed: number; remaining: number }
  | { ok: false; message: string; retryable: boolean }

const MAIL_LOOP_LIMIT = 40

async function postUltraGrantMail(options: {
  accessToken: string
  request: UltraGrantMailRequest
}): Promise<
  | {
      ok: boolean
      status: number
      sent: number
      skipped: number
      failed: number
      remaining: number
    }
  | null
> {
  const body: Record<string, string> = {}
  if (options.request.userId) body.userId = options.request.userId
  if (options.request.groupId) body.groupId = options.request.groupId

  const response = await fetch('/api/ultra-grant-mail', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${options.accessToken}`,
    },
    body: JSON.stringify(body),
  })
  const payload = (await response.json().catch(() => null)) as
    | Record<string, unknown>
    | null
  if (!payload) return null
  return {
    ok: payload.ok === true,
    status: response.status,
    sent: typeof payload.sent === 'number' ? payload.sent : 0,
    skipped: typeof payload.skipped === 'number' ? payload.skipped : 0,
    failed: typeof payload.failed === 'number' ? payload.failed : 0,
    remaining:
      typeof payload.remaining === 'number' ? payload.remaining : 0,
  }
}

export async function sendUltraGrantMail(options: {
  mode: DataBackendMode
  accessToken: string | null
  request: UltraGrantMailRequest
}): Promise<UltraGrantMailResult> {
  if (options.mode === 'local') {
    return { ok: true, sent: 0, skipped: 0, failed: 0, remaining: 0 }
  }
  if (!options.accessToken) {
    return {
      ok: false,
      message: 'Ultra ist aktiv, die E-Mail konnte nicht gesendet werden.',
      retryable: true,
    }
  }

  let sent = 0
  let skipped = 0
  let failed = 0
  let remaining = Number.POSITIVE_INFINITY
  let previousRemaining = Number.POSITIVE_INFINITY

  try {
    for (let step = 0; step < MAIL_LOOP_LIMIT; step += 1) {
      const result = await postUltraGrantMail({
        accessToken: options.accessToken,
        request: options.request,
      })
      if (!result) {
        return {
          ok: false,
          message: 'Ultra ist aktiv, die E-Mail konnte nicht gesendet werden.',
          retryable: true,
        }
      }

      sent += result.sent
      skipped += result.skipped
      failed += result.failed
      remaining = result.remaining

      if (!result.ok || result.status >= 400 || result.failed > 0) {
        return {
          ok: false,
          message:
            'Ultra ist aktiv, die E-Mail konnte nicht gesendet werden.',
          retryable: true,
        }
      }

      if (remaining <= 0) {
        return { ok: true, sent, skipped, failed, remaining: 0 }
      }

      // No progress: remaining did not fall and nothing was sent.
      if (result.sent === 0 && remaining >= previousRemaining) {
        return {
          ok: false,
          message:
            'Ultra ist aktiv, die E-Mail konnte nicht gesendet werden.',
          retryable: true,
        }
      }
      previousRemaining = remaining
    }
  } catch {
    return {
      ok: false,
      message: 'Ultra ist aktiv, die E-Mail konnte nicht gesendet werden.',
      retryable: true,
    }
  }

  return {
    ok: false,
    message: 'Ultra ist aktiv, die E-Mail konnte nicht gesendet werden.',
    retryable: true,
  }
}
