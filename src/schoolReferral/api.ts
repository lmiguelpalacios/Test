import type { DataBackendMode } from '../supabase/env'
import { getSupabaseClient } from '../supabase/client'
import { isSchoolContactStatus } from '../schoolContact/rules'
import {
  approveDemoSchoolReferralPrize,
  listDemoSchoolReferralPrizes,
  markDemoSchoolReferralPaidOutside,
  markDemoSchoolReferralPayment,
  rejectDemoSchoolReferralPrize,
} from './localStore'
import { isSchoolReferralPrizeStatus } from './rules'
import {
  SCHOOL_REFERRAL_AUTO_PAYOUT,
  SCHOOL_REFERRAL_PRIZE_AMOUNT_CENTS,
  SCHOOL_REFERRAL_PRIZE_CURRENCY,
  SCHOOL_REFERRAL_PRIZE_GROSS,
  type ApproveSchoolReferralPrizeResult,
  type MarkSchoolReferralPaidOutsideResult,
  type MarkSchoolReferralPaymentResult,
  type RejectSchoolReferralPrizeResult,
  type SchoolReferralPrize,
} from './types'

function mapRow(raw: Record<string, unknown>): SchoolReferralPrize | null {
  if (typeof raw.id !== 'string') return null
  if (!isSchoolReferralPrizeStatus(raw.status)) return null
  const contactStatusRaw = raw.contact_status ?? raw.contactStatus ?? 'neu'
  const contactStatus = isSchoolContactStatus(contactStatusRaw)
    ? contactStatusRaw
    : String(contactStatusRaw)
  return {
    id: raw.id,
    schoolContactId: String(
      raw.school_contact_id ?? raw.schoolContactId ?? '',
    ),
    schoolName: String(raw.school_name ?? raw.schoolName ?? ''),
    contactStatus,
    referrerDisplay: String(
      raw.referrer_display ?? raw.referrerDisplay ?? '',
    ),
    referrerEmail:
      typeof (raw.referrer_email ?? raw.referrerEmail) === 'string'
        ? String(raw.referrer_email ?? raw.referrerEmail) || null
        : null,
    referrerUserId:
      typeof (raw.referrer_user_id ?? raw.referrerUserId) === 'string'
        ? String(raw.referrer_user_id ?? raw.referrerUserId)
        : null,
    prizeAmountCents:
      typeof raw.prize_amount_cents === 'number'
        ? raw.prize_amount_cents
        : typeof raw.prizeAmountCents === 'number'
          ? raw.prizeAmountCents
          : SCHOOL_REFERRAL_PRIZE_AMOUNT_CENTS,
    prizeCurrency: SCHOOL_REFERRAL_PRIZE_CURRENCY,
    prizeGross: SCHOOL_REFERRAL_PRIZE_GROSS,
    paymentConfirmed: Boolean(
      raw.payment_confirmed ?? raw.paymentConfirmed ?? false,
    ),
    paymentConfirmedAt:
      typeof (raw.payment_confirmed_at ?? raw.paymentConfirmedAt) === 'string'
        ? String(raw.payment_confirmed_at ?? raw.paymentConfirmedAt)
        : null,
    paymentConfirmedBy:
      typeof (raw.payment_confirmed_by ?? raw.paymentConfirmedBy) === 'string'
        ? String(raw.payment_confirmed_by ?? raw.paymentConfirmedBy)
        : null,
    paymentNote:
      typeof (raw.payment_note ?? raw.paymentNote) === 'string'
        ? String(raw.payment_note ?? raw.paymentNote)
        : null,
    status: raw.status,
    approvedAt:
      typeof (raw.approved_at ?? raw.approvedAt) === 'string'
        ? String(raw.approved_at ?? raw.approvedAt)
        : null,
    approvedBy:
      typeof (raw.approved_by ?? raw.approvedBy) === 'string'
        ? String(raw.approved_by ?? raw.approvedBy)
        : null,
    approvalNote:
      typeof (raw.approval_note ?? raw.approvalNote) === 'string'
        ? String(raw.approval_note ?? raw.approvalNote)
        : null,
    rejectedAt:
      typeof (raw.rejected_at ?? raw.rejectedAt) === 'string'
        ? String(raw.rejected_at ?? raw.rejectedAt)
        : null,
    rejectedBy:
      typeof (raw.rejected_by ?? raw.rejectedBy) === 'string'
        ? String(raw.rejected_by ?? raw.rejectedBy)
        : null,
    rejectionNote:
      typeof (raw.rejection_note ?? raw.rejectionNote) === 'string'
        ? String(raw.rejection_note ?? raw.rejectionNote)
        : null,
    paidOutsideAt:
      typeof (raw.paid_outside_at ?? raw.paidOutsideAt) === 'string'
        ? String(raw.paid_outside_at ?? raw.paidOutsideAt)
        : null,
    paidOutsideBy:
      typeof (raw.paid_outside_by ?? raw.paidOutsideBy) === 'string'
        ? String(raw.paid_outside_by ?? raw.paidOutsideBy)
        : null,
    paidOutsideNote:
      typeof (raw.paid_outside_note ?? raw.paidOutsideNote) === 'string'
        ? String(raw.paid_outside_note ?? raw.paidOutsideNote)
        : null,
    createdAt: String(raw.created_at ?? raw.createdAt ?? ''),
    updatedAt: String(raw.updated_at ?? raw.updatedAt ?? ''),
  }
}

export async function listSchoolReferralPrizes(options: {
  mode: DataBackendMode
}): Promise<
  | {
      ok: true
      items: SchoolReferralPrize[]
      autoPayout: false
      prizeAmountCents: number
      prizeGross: true
    }
  | { ok: false; reason: string }
> {
  if (options.mode === 'local') {
    return {
      ok: true,
      items: listDemoSchoolReferralPrizes(),
      autoPayout: SCHOOL_REFERRAL_AUTO_PAYOUT,
      prizeAmountCents: SCHOOL_REFERRAL_PRIZE_AMOUNT_CENTS,
      prizeGross: SCHOOL_REFERRAL_PRIZE_GROSS,
    }
  }
  const client = getSupabaseClient()
  if (!client) {
    return {
      ok: true,
      items: listDemoSchoolReferralPrizes(),
      autoPayout: SCHOOL_REFERRAL_AUTO_PAYOUT,
      prizeAmountCents: SCHOOL_REFERRAL_PRIZE_AMOUNT_CENTS,
      prizeGross: SCHOOL_REFERRAL_PRIZE_GROSS,
    }
  }
  const { data, error } = await client.rpc('list_school_referral_prizes')
  if (error || !data || typeof data !== 'object') {
    return {
      ok: true,
      items: listDemoSchoolReferralPrizes(),
      autoPayout: SCHOOL_REFERRAL_AUTO_PAYOUT,
      prizeAmountCents: SCHOOL_REFERRAL_PRIZE_AMOUNT_CENTS,
      prizeGross: SCHOOL_REFERRAL_PRIZE_GROSS,
    }
  }
  const payload = data as Record<string, unknown>
  if (payload.ok !== true) {
    return {
      ok: false,
      reason: typeof payload.reason === 'string' ? payload.reason : 'forbidden',
    }
  }
  const rawItems = Array.isArray(payload.items) ? payload.items : []
  const items: SchoolReferralPrize[] = []
  for (const item of rawItems) {
    if (!item || typeof item !== 'object') continue
    const mapped = mapRow(item as Record<string, unknown>)
    if (mapped) items.push(mapped)
  }
  return {
    ok: true,
    items,
    autoPayout: SCHOOL_REFERRAL_AUTO_PAYOUT,
    prizeAmountCents: SCHOOL_REFERRAL_PRIZE_AMOUNT_CENTS,
    prizeGross: SCHOOL_REFERRAL_PRIZE_GROSS,
  }
}

export async function markSchoolReferralPayment(options: {
  mode: DataBackendMode
  id: string
  confirmed: boolean
  note?: string | null
  userId?: string | null
}): Promise<MarkSchoolReferralPaymentResult> {
  if (options.mode === 'local') {
    return markDemoSchoolReferralPayment({
      id: options.id,
      confirmed: options.confirmed,
      note: options.note,
      actorUserId: options.userId,
    })
  }
  const client = getSupabaseClient()
  if (!client) {
    return markDemoSchoolReferralPayment({
      id: options.id,
      confirmed: options.confirmed,
      note: options.note,
      actorUserId: options.userId,
    })
  }
  const { data, error } = await client.rpc('mark_school_referral_payment', {
    p_id: options.id,
    p_confirmed: options.confirmed,
    p_note: options.note ?? null,
  })
  if (error || !data || typeof data !== 'object') {
    return markDemoSchoolReferralPayment({
      id: options.id,
      confirmed: options.confirmed,
      note: options.note,
      actorUserId: options.userId,
    })
  }
  const payload = data as Record<string, unknown>
  if (payload.ok === true && typeof payload.id === 'string') {
    const status = isSchoolReferralPrizeStatus(payload.status)
      ? payload.status
      : 'pending'
    return {
      ok: true,
      id: payload.id,
      paymentConfirmed: Boolean(payload.payment_confirmed),
      status,
      autoPayout: false,
    }
  }
  const reason = payload.reason
  if (
    reason === 'not_authenticated' ||
    reason === 'forbidden' ||
    reason === 'not_found' ||
    reason === 'terminal_status'
  ) {
    return {
      ok: false,
      reason,
      status: isSchoolReferralPrizeStatus(payload.status)
        ? payload.status
        : undefined,
    }
  }
  return { ok: false, reason: 'rpc_unavailable' }
}

export async function approveSchoolReferralPrize(options: {
  mode: DataBackendMode
  id: string
  note?: string | null
  userId?: string | null
}): Promise<ApproveSchoolReferralPrizeResult> {
  if (options.mode === 'local') {
    return approveDemoSchoolReferralPrize({
      id: options.id,
      note: options.note,
      actorUserId: options.userId,
    })
  }
  const client = getSupabaseClient()
  if (!client) {
    return approveDemoSchoolReferralPrize({
      id: options.id,
      note: options.note,
      actorUserId: options.userId,
    })
  }
  const { data, error } = await client.rpc('approve_school_referral_prize', {
    p_id: options.id,
    p_note: options.note ?? null,
  })
  if (error || !data || typeof data !== 'object') {
    return approveDemoSchoolReferralPrize({
      id: options.id,
      note: options.note,
      actorUserId: options.userId,
    })
  }
  const payload = data as Record<string, unknown>
  if (payload.ok === true && typeof payload.id === 'string') {
    return {
      ok: true,
      id: payload.id,
      status: 'approved',
      prizeAmountCents: SCHOOL_REFERRAL_PRIZE_AMOUNT_CENTS,
      prizeGross: true,
      autoPayout: false,
      payout: 'manual_outside_only',
    }
  }
  const reason = payload.reason
  if (
    reason === 'not_authenticated' ||
    reason === 'forbidden' ||
    reason === 'not_found' ||
    reason === 'terminal_status' ||
    reason === 'not_eligible'
  ) {
    return {
      ok: false,
      reason,
      status: isSchoolReferralPrizeStatus(payload.status)
        ? payload.status
        : undefined,
      paymentConfirmed:
        typeof payload.payment_confirmed === 'boolean'
          ? payload.payment_confirmed
          : undefined,
    }
  }
  return { ok: false, reason: 'rpc_unavailable' }
}

export async function rejectSchoolReferralPrize(options: {
  mode: DataBackendMode
  id: string
  note?: string | null
  userId?: string | null
}): Promise<RejectSchoolReferralPrizeResult> {
  if (options.mode === 'local') {
    return rejectDemoSchoolReferralPrize({
      id: options.id,
      note: options.note,
      actorUserId: options.userId,
    })
  }
  const client = getSupabaseClient()
  if (!client) {
    return rejectDemoSchoolReferralPrize({
      id: options.id,
      note: options.note,
      actorUserId: options.userId,
    })
  }
  const { data, error } = await client.rpc('reject_school_referral_prize', {
    p_id: options.id,
    p_note: options.note ?? null,
  })
  if (error || !data || typeof data !== 'object') {
    return rejectDemoSchoolReferralPrize({
      id: options.id,
      note: options.note,
      actorUserId: options.userId,
    })
  }
  const payload = data as Record<string, unknown>
  if (payload.ok === true && typeof payload.id === 'string') {
    return { ok: true, id: payload.id, status: 'rejected', autoPayout: false }
  }
  const reason = payload.reason
  if (
    reason === 'not_authenticated' ||
    reason === 'forbidden' ||
    reason === 'not_found' ||
    reason === 'terminal_status'
  ) {
    return {
      ok: false,
      reason,
      status: isSchoolReferralPrizeStatus(payload.status)
        ? payload.status
        : undefined,
    }
  }
  return { ok: false, reason: 'rpc_unavailable' }
}

export async function markSchoolReferralPaidOutside(options: {
  mode: DataBackendMode
  id: string
  note?: string | null
  userId?: string | null
}): Promise<MarkSchoolReferralPaidOutsideResult> {
  if (options.mode === 'local') {
    return markDemoSchoolReferralPaidOutside({
      id: options.id,
      note: options.note,
      actorUserId: options.userId,
    })
  }
  const client = getSupabaseClient()
  if (!client) {
    return markDemoSchoolReferralPaidOutside({
      id: options.id,
      note: options.note,
      actorUserId: options.userId,
    })
  }
  const { data, error } = await client.rpc(
    'mark_school_referral_paid_outside',
    {
      p_id: options.id,
      p_note: options.note ?? null,
    },
  )
  if (error || !data || typeof data !== 'object') {
    return markDemoSchoolReferralPaidOutside({
      id: options.id,
      note: options.note,
      actorUserId: options.userId,
    })
  }
  const payload = data as Record<string, unknown>
  if (payload.ok === true && typeof payload.id === 'string') {
    return {
      ok: true,
      id: payload.id,
      status: 'paid_outside',
      autoPayout: false,
      payout: 'manual_outside_only',
    }
  }
  const reason = payload.reason
  if (
    reason === 'not_authenticated' ||
    reason === 'forbidden' ||
    reason === 'not_found' ||
    reason === 'not_approved'
  ) {
    return {
      ok: false,
      reason,
      status: isSchoolReferralPrizeStatus(payload.status)
        ? payload.status
        : undefined,
    }
  }
  return { ok: false, reason: 'rpc_unavailable' }
}
