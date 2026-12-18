import type { DataBackendMode } from '../supabase/env'
import { getSupabaseClient } from '../supabase/client'
import {
  isDemoSchoolContactAdmin,
  listDemoSchoolContacts,
  submitDemoSchoolContact,
  updateDemoSchoolContactStatus,
} from './localStore'
import { isSchoolContactStatus, normalizeSchoolContactInput } from './rules'
import type {
  SchoolContactInput,
  SchoolContactRequest,
  SchoolContactStatus,
  SubmitSchoolContactResult,
  UpdateSchoolContactStatusResult,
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

export async function submitSchoolContact(options: {
  mode: DataBackendMode
  input: SchoolContactInput
  userId?: string | null
}): Promise<SubmitSchoolContactResult> {
  if (options.mode === 'local') {
    return submitDemoSchoolContact(options.input, options.userId)
  }
  const client = getSupabaseClient()
  if (!client) {
    return submitDemoSchoolContact(options.input, options.userId)
  }
  const input = normalizeSchoolContactInput(options.input)
  const { data, error } = await client.rpc('submit_school_contact', {
    p_school_name: input.schoolName,
    p_school_type: input.schoolType,
    p_address: input.address,
    p_website: input.website ?? null,
    p_contact_name: input.contactName,
    p_phone: input.phone,
    p_email: input.email,
    p_it_admin_name: input.itAdminName ?? null,
    p_it_admin_email: input.itAdminEmail ?? null,
    p_it_admin_phone: input.itAdminPhone ?? null,
    p_estimated_users: input.estimatedUsers ?? null,
    p_message: input.message ?? null,
    p_referrer_note: input.referrerNote ?? null,
  })
  if (error || !data || typeof data !== 'object') {
    // Migration not applied — demo fallback so Preview does not crash.
    return submitDemoSchoolContact(options.input, options.userId)
  }
  const payload = data as Record<string, unknown>
  if (payload.ok === true && typeof payload.id === 'string') {
    const status = isSchoolContactStatus(payload.status)
      ? payload.status
      : 'neu'
    return { ok: true, id: payload.id, status }
  }
  const reason = payload.reason
  if (
    reason === 'validation' ||
    reason === 'invalid_email' ||
    reason === 'invalid_it_admin_email' ||
    reason === 'invalid_users' ||
    reason === 'insert_failed'
  ) {
    return { ok: false, reason }
  }
  return { ok: false, reason: 'rpc_unavailable' }
}

export async function listSchoolContacts(options: {
  mode: DataBackendMode
}): Promise<{ ok: true; items: SchoolContactRequest[] } | { ok: false; reason: string }> {
  if (options.mode === 'local') {
    return { ok: true, items: listDemoSchoolContacts() }
  }
  const client = getSupabaseClient()
  if (!client) {
    return { ok: true, items: listDemoSchoolContacts() }
  }
  const { data, error } = await client.rpc('list_school_contacts')
  if (error || !data || typeof data !== 'object') {
    return { ok: true, items: listDemoSchoolContacts() }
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
    return updateDemoSchoolContactStatus({
      id: options.id,
      status: options.status,
      note: options.note,
      changedBy: options.userId,
    })
  }
  const { data, error } = await client.rpc('update_school_contact_status', {
    p_id: options.id,
    p_status: options.status,
    p_note: options.note ?? null,
  })
  if (error || !data || typeof data !== 'object') {
    return updateDemoSchoolContactStatus({
      id: options.id,
      status: options.status,
      note: options.note,
      changedBy: options.userId,
    })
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
  orgRole?: string | null
}): Promise<boolean> {
  if (options.mode === 'local') {
    return isDemoSchoolContactAdmin()
  }
  // Online: org owners manage the intake pipeline (matches SQL helper).
  if (options.orgRole === 'owner') return true
  const client = getSupabaseClient()
  if (!client) return isDemoSchoolContactAdmin()
  const { data, error } = await client.rpc('is_school_contact_admin')
  if (error) {
    // Migration missing — fall back to owner role only.
    return options.orgRole === 'owner'
  }
  return data === true
}
