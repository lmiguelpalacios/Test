import { getSupabaseClient } from '../supabase/client'
import type { DataBackendMode } from '../supabase/env'
import {
  markDemoUltraNoticeSeen,
  readDemoPendingUltraNotice,
} from './localStore'

export type PendingUltraNotice =
  | { ok: true; show: boolean; endsAt: string | null }
  | { ok: false }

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
    }
  } catch {
    return { ok: false }
  }
}

export async function markPendingUltraNoticeSeen(options: {
  mode: DataBackendMode
}): Promise<boolean> {
  if (options.mode === 'local') {
    try {
      markDemoUltraNoticeSeen()
      return true
    } catch {
      return false
    }
  }

  const client = getSupabaseClient()
  if (!client) return false
  try {
    const { error } = await client.rpc('mark_ultra_grant_notices_seen')
    return !error
  } catch {
    return false
  }
}

export type UltraGrantMailRequest =
  | { userId: string; groupId?: undefined }
  | { groupId: string; userId?: string }

export type UltraGrantMailResult =
  | { ok: true; sent: number; skipped: number; failed: number }
  | { ok: false; message: string; retryable: boolean }

export async function sendUltraGrantMail(options: {
  mode: DataBackendMode
  accessToken: string | null
  request: UltraGrantMailRequest
}): Promise<UltraGrantMailResult> {
  if (options.mode === 'local') {
    return { ok: true, sent: 0, skipped: 0, failed: 0 }
  }
  if (!options.accessToken) {
    return {
      ok: false,
      message: 'Ultra ist aktiv, die E-Mail konnte nicht gesendet werden.',
      retryable: true,
    }
  }

  const body: Record<string, string> = {}
  if (options.request.userId) body.userId = options.request.userId
  if (options.request.groupId) body.groupId = options.request.groupId

  try {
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
    const failed = typeof payload?.failed === 'number' ? payload.failed : 0
    const sent = typeof payload?.sent === 'number' ? payload.sent : 0
    const skipped = typeof payload?.skipped === 'number' ? payload.skipped : 0
    if (!response.ok || payload?.ok !== true || failed > 0) {
      return {
        ok: false,
        message:
          'Ultra ist aktiv, die E-Mail konnte nicht gesendet werden.',
        retryable: true,
      }
    }
    return { ok: true, sent, skipped, failed }
  } catch {
    return {
      ok: false,
      message: 'Ultra ist aktiv, die E-Mail konnte nicht gesendet werden.',
      retryable: true,
    }
  }
}
