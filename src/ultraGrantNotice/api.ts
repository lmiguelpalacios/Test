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
const HARD_ABORT_STATUSES = new Set([401, 403, 429])

function mailFailureMessage(sent: number, failed: number): string {
  if (sent > 0 || failed > 0) {
    return `Ultra ist aktiv. ${sent} E-Mail(s) gesendet, ${failed} fehlgeschlagen.`
  }
  return 'Ultra ist aktiv, die E-Mail konnte nicht gesendet werden.'
}

function mailInFlightMessage(inFlight: number): string {
  if (inFlight === 1) {
    return 'Ultra ist aktiv. Für 1 E-Mail ist der Versand noch nicht bestätigt. Bitte in 2 Minuten erneut versuchen.'
  }
  return `Ultra ist aktiv. Für ${inFlight} E-Mails ist der Versand noch nicht bestätigt. Bitte in 2 Minuten erneut versuchen.`
}

async function postUltraGrantMail(options: {
  accessToken: string
  request: UltraGrantMailRequest
  excludeIds: string[]
}): Promise<
  | {
      ok: boolean
      status: number
      sent: number
      skipped: number
      failed: number
      remaining: number
      inFlight: number | null
      attemptedIds: string[]
    }
  | null
> {
  const body: Record<string, unknown> = {}
  if (options.request.userId) body.userId = options.request.userId
  if (options.request.groupId) body.groupId = options.request.groupId
  if (options.excludeIds.length > 0) body.excludeIds = options.excludeIds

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
  const attemptedIds = Array.isArray(payload.attemptedIds)
    ? payload.attemptedIds.filter((item): item is string => typeof item === 'string')
    : []
  return {
    ok: payload.ok === true,
    status: response.status,
    sent: typeof payload.sent === 'number' ? payload.sent : 0,
    skipped: typeof payload.skipped === 'number' ? payload.skipped : 0,
    failed: typeof payload.failed === 'number' ? payload.failed : 0,
    remaining:
      typeof payload.remaining === 'number' ? payload.remaining : 0,
    inFlight:
      typeof payload.inFlight === 'number' && Number.isFinite(payload.inFlight)
        ? payload.inFlight
        : null,
    attemptedIds,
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
  const excludeIds: string[] = []
  const seen = new Set<string>()

  try {
    for (let step = 0; step < MAIL_LOOP_LIMIT; step += 1) {
      const result = await postUltraGrantMail({
        accessToken: options.accessToken,
        request: options.request,
        excludeIds,
      })
      if (!result) {
        return {
          ok: false,
          message: mailFailureMessage(sent, failed),
          retryable: true,
        }
      }

      sent += result.sent
      skipped += result.skipped
      failed += result.failed
      remaining = result.remaining

      // Hard failures stop the run. Per-recipient failures continue.
      if (
        HARD_ABORT_STATUSES.has(result.status) ||
        result.status === 503 ||
        (result.status >= 400 && result.attemptedIds.length === 0 && result.failed === 0 && result.sent === 0)
      ) {
        return {
          ok: false,
          message: mailFailureMessage(sent, failed),
          retryable: true,
        }
      }

      let added = 0
      for (const id of result.attemptedIds) {
        if (seen.has(id)) continue
        seen.add(id)
        excludeIds.push(id)
        added += 1
      }

      if (remaining <= 0) {
        if (result.inFlight === null) {
          return {
            ok: false,
            message: mailFailureMessage(sent, failed),
            retryable: true,
          }
        }
        if (result.inFlight > 0) {
          return {
            ok: false,
            message: mailInFlightMessage(result.inFlight),
            retryable: true,
          }
        }
        if (failed > 0) {
          return {
            ok: false,
            message: mailFailureMessage(sent, failed),
            retryable: true,
          }
        }
        return { ok: true, sent, skipped, failed, remaining: 0 }
      }

      // No new recipient this call: stop instead of retrying the same rows.
      if (added === 0) {
        return {
          ok: false,
          message: mailFailureMessage(sent, failed),
          retryable: true,
        }
      }
    }
  } catch {
    return {
      ok: false,
      message: mailFailureMessage(sent, failed),
      retryable: true,
    }
  }

  return {
    ok: false,
    message: mailFailureMessage(sent, failed),
    retryable: true,
  }
}
