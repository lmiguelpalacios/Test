import type { DataBackendMode } from '../supabase/env'
import { getSupabaseClient } from '../supabase/client'
import {
  isDemoSchoolContactAdmin,
  listDemoSchoolContacts,
  submitDemoSchoolContact,
  updateDemoSchoolContactStatus,
} from './localStore'
import { isSchoolContactStatus, normalizeSchoolContactInput } from './rules'
import {
  SCHOOL_CONTACT_API_PATH,
  type SchoolContactInput,
  type SchoolContactRequest,
  type SchoolContactStatus,
  type SubmitSchoolContactResult,
  type UpdateSchoolContactStatusResult,
} from './types'

function mapRow(raw: Record<string, unknown>): SchoolContactRequest | null {
  if (typeof raw.id !== 'string') return null
  if (!isSchoolContactStatus(raw.status)) return null
  return {
    id: raw.id,
    schoolName: String(raw.school_name ?? raw.schoolName ?? ''),
    schoolType: String(raw.school_type ?? raw.schoolType ?? ''),
    address: String(raw.address ?? ''),
    website:
      typeof raw.website === 'string' && raw.website
        ? raw.website
        : undefined,
    contactName: String(raw.contact_name ?? raw.contactName ?? ''),
    phone: String(raw.phone ?? ''),
    email: String(raw.email ?? ''),
    itAdminName:
      typeof (raw.it_admin_name ?? raw.itAdminName) === 'string'
        ? String(raw.it_admin_name ?? raw.itAdminName) || undefined
        : undefined,
    itAdminEmail:
      typeof (raw.it_admin_email ?? raw.itAdminEmail) === 'string'
        ? String(raw.it_admin_email ?? raw.itAdminEmail) || undefined
        : undefined,
    itAdminPhone:
      typeof (raw.it_admin_phone ?? raw.itAdminPhone) === 'string'
        ? String(raw.it_admin_phone ?? raw.itAdminPhone) || undefined
        : undefined,
    estimatedUsers:
      typeof raw.estimated_users === 'number'
        ? raw.estimated_users
        : typeof raw.estimatedUsers === 'number'
          ? raw.estimatedUsers
          : null,
    message:
      typeof (raw.message ?? '') === 'string' && raw.message
        ? String(raw.message)
        : undefined,
    referrerNote:
      typeof (raw.referrer_note ?? raw.referrerNote) === 'string'
        ? String(raw.referrer_note ?? raw.referrerNote) || undefined
        : undefined,
    status: raw.status,
    statusNote:
      typeof (raw.status_note ?? raw.statusNote) === 'string'
        ? String(raw.status_note ?? raw.statusNote)
        : null,
    statusChangedAt:
      typeof (raw.status_changed_at ?? raw.statusChangedAt) === 'string'
        ? String(raw.status_changed_at ?? raw.statusChangedAt)
        : null,
    statusChangedBy:
      typeof (raw.status_changed_by ?? raw.statusChangedBy) === 'string'
        ? String(raw.status_changed_by ?? raw.statusChangedBy)
        : null,
    submittedBy:
      typeof (raw.submitted_by ?? raw.submittedBy) === 'string'
        ? String(raw.submitted_by ?? raw.submittedBy)
        : null,
    createdAt: String(raw.created_at ?? raw.createdAt ?? ''),
    updatedAt: String(raw.updated_at ?? raw.updatedAt ?? ''),
  }
}

async function readJson(
  response: Response,
): Promise<Record<string, unknown> | null> {
  try {
    const parsed = (await response.json()) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {
    /* ignore */
  }
  return null
}

export async function submitSchoolContact(options: {
  mode: DataBackendMode
  input: SchoolContactInput
  /** Local/demo only — never sent to the online API (server verifies Bearer). */
  userId?: string | null
  /** Honeypot — must be empty for humans. */
  companyUrl?: string
}): Promise<SubmitSchoolContactResult> {
  if (options.mode === 'local') {
    return submitDemoSchoolContact(options.input, options.userId)
  }

  // Online: Pages Function only — never silent demo fallback (A1 / A4).
  // Never send userId in the body; attach a verified session Bearer if present.
  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    }
    const client = getSupabaseClient()
    if (client) {
      const { data } = await client.auth.getSession()
      const accessToken = data.session?.access_token?.trim()
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`
      }
    }

    const response = await fetch(SCHOOL_CONTACT_API_PATH, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...normalizeSchoolContactInput(options.input),
        companyUrl: options.companyUrl ?? '',
      }),
    })
    const payload = await readJson(response)
    if (!payload) {
      return { ok: false, reason: 'rpc_unavailable' }
    }
    if (payload.ok === true && typeof payload.id === 'string') {
      const status = isSchoolContactStatus(payload.status)
        ? payload.status
        : 'neu'
      return { ok: true, id: payload.id, status }
    }
    const code = typeof payload.code === 'string' ? payload.code : ''
    if (
      code === 'validation' ||
      code === 'invalid_email' ||
      code === 'invalid_it_admin_email' ||
      code === 'invalid_users' ||
      code === 'insert_failed' ||
      code === 'rate_limited' ||
      code === 'spam' ||
      code === 'rpc_unavailable' ||
      code === 'client_missing'
    ) {
      return { ok: false, reason: code }
    }
    if (response.status === 429) {
      return { ok: false, reason: 'rate_limited' }
    }
    return { ok: false, reason: 'rpc_unavailable' }
  } catch {
    return { ok: false, reason: 'rpc_unavailable' }
  }
}

export async function listSchoolContacts(options: {
  mode: DataBackendMode
}): Promise<
  { ok: true; items: SchoolContactRequest[] } | { ok: false; reason: string }
> {
  if (options.mode === 'local') {
    return { ok: true, items: listDemoSchoolContacts() }
  }
  const client = getSupabaseClient()
  if (!client) {
    return { ok: false, reason: 'client_missing' }
  }
  const { data, error } = await client.rpc('list_school_contacts')
  if (error || !data || typeof data !== 'object') {
    return { ok: false, reason: 'rpc_unavailable' }
  }
  const payload = data as Record<string, unknown>
  if (payload.ok !== true) {
    return {
      ok: false,
      reason: typeof payload.reason === 'string' ? payload.reason : 'forbidden',
    }
  }
  const rawItems = Array.isArray(payload.items) ? payload.items : []
  const items: SchoolContactRequest[] = []
  for (const item of rawItems) {
    if (!item || typeof item !== 'object') continue
    const mapped = mapRow(item as Record<string, unknown>)
    if (mapped) items.push(mapped)
  }
  return { ok: true, items }
}

export async function updateSchoolContactStatus(options: {
  mode: DataBackendMode
  id: string
  status: SchoolContactStatus
  note?: string | null
  userId?: string | null
}): Promise<UpdateSchoolContactStatusResult> {
  if (options.mode === 'local') {
    return updateDemoSchoolContactStatus({
      id: options.id,
      status: options.status,
      note: options.note,
      changedBy: options.userId,
    })
  }
  const client = getSupabaseClient()
  if (!client) {
    return { ok: false, reason: 'client_missing' }
  }
  const { data, error } = await client.rpc('update_school_contact_status', {
    p_id: options.id,
    p_status: options.status,
    p_note: options.note ?? null,
  })
  if (error || !data || typeof data !== 'object') {
    return { ok: false, reason: 'rpc_unavailable' }
  }
  const payload = data as Record<string, unknown>
  if (payload.ok === true && typeof payload.id === 'string') {
    const status = isSchoolContactStatus(payload.status)
      ? payload.status
      : options.status
    const fromStatus = isSchoolContactStatus(payload.from_status)
      ? payload.from_status
      : status
    return { ok: true, id: payload.id, fromStatus, status }
  }
  const reason = payload.reason
  if (
    reason === 'not_authenticated' ||
    reason === 'forbidden' ||
    reason === 'invalid_status' ||
    reason === 'not_found'
  ) {
    return { ok: false, reason }
  }
  return { ok: false, reason: 'rpc_unavailable' }
}

export async function canManageSchoolContacts(options: {
  mode: DataBackendMode
}): Promise<boolean> {
  if (options.mode === 'local') {
    return isDemoSchoolContactAdmin()
  }
  const client = getSupabaseClient()
  if (!client) return false
  const { data, error } = await client.rpc('is_school_contact_admin')
  if (error) return false
  return data === true
}
