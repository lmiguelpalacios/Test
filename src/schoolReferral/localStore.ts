import {
  listDemoSchoolContacts,
  submitDemoSchoolContact,
  updateDemoSchoolContactStatus,
} from '../schoolContact/localStore'
import type { SchoolContactStatus } from '../schoolContact/types'
import {
  canApprovePrize,
  computePrizeStatus,
  isSchoolReferralPrizeStatus,
} from './rules'
import {
  SCHOOL_REFERRAL_AUTO_PAYOUT,
  SCHOOL_REFERRAL_PRIZE_AMOUNT_CENTS,
  SCHOOL_REFERRAL_PRIZE_CURRENCY,
  SCHOOL_REFERRAL_PRIZE_GROSS,
  type ApproveSchoolReferralPrizeResult,
  type MarkSchoolReferralPaidOutsideResult,
  type MarkSchoolReferralPaymentResult,
  type RejectSchoolReferralPrizeResult,
  type SchoolReferralAuditEntry,
  type SchoolReferralPrize,
} from './types'

const PRIZES_KEY = 'fibuflow.demoSchoolReferralPrizes'
const AUDIT_KEY = 'fibuflow.demoSchoolReferralAudit'

type KvStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

let storageOverride: KvStorage | null = null

export function setDemoSchoolReferralStorage(storage: KvStorage | null): void {
  storageOverride = storage
}

function getStorage(): KvStorage | null {
  if (storageOverride) return storageOverride
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage
    }
  } catch {
    /* ignore */
  }
  return null
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function readJson<T>(key: string, fallback: T): T {
  const storage = getStorage()
  if (!storage) return fallback
  return safeParse<T>(storage.getItem(key), fallback)
}

function writeJson(key: string, value: unknown): void {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.setItem(key, JSON.stringify(value))
  } catch {
    /* ignore */
  }
}

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `demo-school-ref-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function readPrizes(): SchoolReferralPrize[] {
  const rows = readJson<SchoolReferralPrize[]>(PRIZES_KEY, [])
  return rows.filter(
    (row) =>
      row &&
      typeof row.id === 'string' &&
      isSchoolReferralPrizeStatus(row.status),
  )
}

function writePrizes(rows: SchoolReferralPrize[]): void {
  writeJson(PRIZES_KEY, rows)
}

function appendAudit(
  entry: Omit<SchoolReferralAuditEntry, 'id' | 'createdAt'> & {
    id?: string
    createdAt?: string
  },
): void {
  const next: SchoolReferralAuditEntry = {
    id: entry.id ?? newId(),
    prizeId: entry.prizeId,
    schoolContactId: entry.schoolContactId,
    eventType: entry.eventType,
    actorUserId: entry.actorUserId,
    details: entry.details,
    createdAt: entry.createdAt ?? new Date().toISOString(),
  }
  const prev = readJson<SchoolReferralAuditEntry[]>(AUDIT_KEY, [])
  writeJson(AUDIT_KEY, [next, ...prev].slice(0, 200))
}

function refreshPrize(
  prize: SchoolReferralPrize,
  contactStatus: SchoolContactStatus | string,
): SchoolReferralPrize {
  const nextStatus = computePrizeStatus({
    contactStatus,
    paymentConfirmed: prize.paymentConfirmed,
    currentStatus: prize.status,
  })
  if (nextStatus === prize.status) return prize
  const updated: SchoolReferralPrize = {
    ...prize,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  }
  appendAudit({
    prizeId: prize.id,
    schoolContactId: prize.schoolContactId,
    eventType:
      nextStatus === 'eligible' ? 'became_eligible' : 'became_pending',
    actorUserId: null,
    details: {
      contact_status: contactStatus,
      payment_confirmed: prize.paymentConfirmed,
      from_status: prize.status,
      to_status: nextStatus,
      auto_payout: SCHOOL_REFERRAL_AUTO_PAYOUT,
    },
  })
  return updated
}

function contactStatusFor(
  schoolContactId: string,
): SchoolContactStatus | string {
  const contact = listDemoSchoolContacts().find(
    (row) => row.id === schoolContactId,
  )
  return contact?.status ?? 'neu'
}

export function ensureDemoSchoolReferralPrize(options: {
  schoolContactId: string
  schoolName: string
  contactStatus: SchoolContactStatus | string
  referrerDisplay: string
  referrerUserId?: string | null
}): SchoolReferralPrize | null {
  const referrer = options.referrerDisplay.trim()
  if (!referrer) return null

  const rows = readPrizes()
  const existing = rows.find(
    (row) => row.schoolContactId === options.schoolContactId,
  )
  if (existing) {
    const refreshed = refreshPrize(existing, options.contactStatus)
    if (refreshed !== existing) {
      writePrizes(
        rows.map((row) => (row.id === existing.id ? refreshed : row)),
      )
    }
    return refreshed
  }

  const now = new Date().toISOString()
  const prize: SchoolReferralPrize = {
    id: newId(),
    schoolContactId: options.schoolContactId,
    schoolName: options.schoolName,
    contactStatus: options.contactStatus,
    referrerDisplay: referrer,
    referrerEmail: null,
    referrerUserId: options.referrerUserId ?? null,
    prizeAmountCents: SCHOOL_REFERRAL_PRIZE_AMOUNT_CENTS,
    prizeCurrency: SCHOOL_REFERRAL_PRIZE_CURRENCY,
    prizeGross: SCHOOL_REFERRAL_PRIZE_GROSS,
    paymentConfirmed: false,
    paymentConfirmedAt: null,
    paymentConfirmedBy: null,
    paymentNote: null,
    status: 'pending',
    approvedAt: null,
    approvedBy: null,
    approvalNote: null,
    rejectedAt: null,
    rejectedBy: null,
    rejectionNote: null,
    paidOutsideAt: null,
    paidOutsideBy: null,
    paidOutsideNote: null,
    createdAt: now,
    updatedAt: now,
  }
  appendAudit({
    prizeId: prize.id,
    schoolContactId: prize.schoolContactId,
    eventType: 'prize_created',
    actorUserId: options.referrerUserId ?? null,
    details: {
      referrer_display: referrer,
      prize_amount_cents: SCHOOL_REFERRAL_PRIZE_AMOUNT_CENTS,
      prize_gross: true,
      auto_payout: false,
    },
  })
  const refreshed = refreshPrize(prize, options.contactStatus)
  writePrizes([refreshed, ...rows])
  return refreshed
}

/** Sync prizes from demo school contacts that have Empfehler. */
export function syncDemoSchoolReferralPrizesFromContacts(): SchoolReferralPrize[] {
  const contacts = listDemoSchoolContacts()
  for (const contact of contacts) {
    if (!contact.referrerNote?.trim()) continue
    ensureDemoSchoolReferralPrize({
      schoolContactId: contact.id,
      schoolName: contact.schoolName,
      contactStatus: contact.status,
      referrerDisplay: contact.referrerNote,
      // Never treat the contact submitter as the referrer (no self-referral).
      referrerUserId: null,
    })
  }
  const rows = readPrizes()
  const next = rows.map((prize) => {
    const contact = contacts.find((row) => row.id === prize.schoolContactId)
    const status = contact?.status ?? prize.contactStatus
    const refreshed = refreshPrize(
      {
        ...prize,
        schoolName: contact?.schoolName ?? prize.schoolName,
        contactStatus: status,
      },
      status,
    )
    return refreshed
  })
  writePrizes(next)
  return [...next].sort((a, b) =>
    a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0,
  )
}

export function listDemoSchoolReferralPrizes(): SchoolReferralPrize[] {
  return syncDemoSchoolReferralPrizesFromContacts()
}

export function markDemoSchoolReferralPayment(options: {
  id: string
  confirmed: boolean
  note?: string | null
  actorUserId?: string | null
}): MarkSchoolReferralPaymentResult {
  const rows = readPrizes()
  const index = rows.findIndex((row) => row.id === options.id)
  if (index < 0) return { ok: false, reason: 'not_found' }
  const prev = rows[index]!
  if (
    prev.status === 'approved' ||
    prev.status === 'rejected' ||
    prev.status === 'paid_outside'
  ) {
    return { ok: false, reason: 'terminal_status', status: prev.status }
  }

  const now = new Date().toISOString()
  const note =
    options.note != null && options.note.trim()
      ? options.note.trim()
      : prev.paymentNote
  let next: SchoolReferralPrize = {
    ...prev,
    paymentConfirmed: options.confirmed,
    paymentConfirmedAt: options.confirmed ? now : null,
    paymentConfirmedBy: options.confirmed ? (options.actorUserId ?? null) : null,
    paymentNote: note,
    updatedAt: now,
  }
  appendAudit({
    prizeId: next.id,
    schoolContactId: next.schoolContactId,
    eventType: 'payment_marked',
    actorUserId: options.actorUserId ?? null,
    details: {
      payment_confirmed: options.confirmed,
      note,
      auto_payout: false,
    },
  })
  next = refreshPrize(next, contactStatusFor(next.schoolContactId))
  rows[index] = next
  writePrizes(rows)
  return {
    ok: true,
    id: next.id,
    paymentConfirmed: next.paymentConfirmed,
    status: next.status,
    autoPayout: false,
  }
}

export function approveDemoSchoolReferralPrize(options: {
  id: string
  note?: string | null
  actorUserId?: string | null
}): ApproveSchoolReferralPrizeResult {
  const rows = readPrizes()
  const index = rows.findIndex((row) => row.id === options.id)
  if (index < 0) return { ok: false, reason: 'not_found' }
  let prev = rows[index]!
  prev = refreshPrize(prev, contactStatusFor(prev.schoolContactId))
  rows[index] = prev
  writePrizes(rows)

  const gate = canApprovePrize({
    contactStatus: contactStatusFor(prev.schoolContactId),
    paymentConfirmed: prev.paymentConfirmed,
    status: prev.status,
  })
  if (!gate.ok) {
    return {
      ok: false,
      reason: gate.reason,
      status: prev.status,
      paymentConfirmed: prev.paymentConfirmed,
    }
  }

  const now = new Date().toISOString()
  const note =
    options.note != null && options.note.trim()
      ? options.note.trim()
      : prev.approvalNote
  const next: SchoolReferralPrize = {
    ...prev,
    status: 'approved',
    approvedAt: now,
    approvedBy: options.actorUserId ?? null,
    approvalNote: note,
    updatedAt: now,
  }
  rows[index] = next
  writePrizes(rows)
  appendAudit({
    prizeId: next.id,
    schoolContactId: next.schoolContactId,
    eventType: 'prize_approved',
    actorUserId: options.actorUserId ?? null,
    details: {
      prize_amount_cents: SCHOOL_REFERRAL_PRIZE_AMOUNT_CENTS,
      prize_gross: true,
      note,
      auto_payout: false,
      payout: 'manual_outside_only',
    },
  })
  // Explicit: no Stripe / wallet / entitlement side effect in demo either.
  return {
    ok: true,
    id: next.id,
    status: 'approved',
    prizeAmountCents: SCHOOL_REFERRAL_PRIZE_AMOUNT_CENTS,
    prizeGross: true,
    autoPayout: false,
    payout: 'manual_outside_only',
  }
}

export function rejectDemoSchoolReferralPrize(options: {
  id: string
  note?: string | null
  actorUserId?: string | null
}): RejectSchoolReferralPrizeResult {
  const rows = readPrizes()
  const index = rows.findIndex((row) => row.id === options.id)
  if (index < 0) return { ok: false, reason: 'not_found' }
  const prev = rows[index]!
  if (
    prev.status === 'approved' ||
    prev.status === 'rejected' ||
    prev.status === 'paid_outside'
  ) {
    return { ok: false, reason: 'terminal_status', status: prev.status }
  }
  const now = new Date().toISOString()
  const note =
    options.note != null && options.note.trim()
      ? options.note.trim()
      : prev.rejectionNote
  const next: SchoolReferralPrize = {
    ...prev,
    status: 'rejected',
    rejectedAt: now,
    rejectedBy: options.actorUserId ?? null,
    rejectionNote: note,
    updatedAt: now,
  }
  rows[index] = next
  writePrizes(rows)
  appendAudit({
    prizeId: next.id,
    schoolContactId: next.schoolContactId,
    eventType: 'prize_rejected',
    actorUserId: options.actorUserId ?? null,
    details: { note, auto_payout: false },
  })
  return { ok: true, id: next.id, status: 'rejected', autoPayout: false }
}

export function markDemoSchoolReferralPaidOutside(options: {
  id: string
  note?: string | null
  actorUserId?: string | null
}): MarkSchoolReferralPaidOutsideResult {
  const rows = readPrizes()
  const index = rows.findIndex((row) => row.id === options.id)
  if (index < 0) return { ok: false, reason: 'not_found' }
  const prev = rows[index]!
  if (prev.status !== 'approved') {
    return { ok: false, reason: 'not_approved', status: prev.status }
  }
  const now = new Date().toISOString()
  const note =
    options.note != null && options.note.trim()
      ? options.note.trim()
      : prev.paidOutsideNote
  const next: SchoolReferralPrize = {
    ...prev,
    status: 'paid_outside',
    paidOutsideAt: now,
    paidOutsideBy: options.actorUserId ?? null,
    paidOutsideNote: note,
    updatedAt: now,
  }
  rows[index] = next
  writePrizes(rows)
  appendAudit({
    prizeId: next.id,
    schoolContactId: next.schoolContactId,
    eventType: 'paid_outside',
    actorUserId: options.actorUserId ?? null,
    details: {
      note,
      auto_payout: false,
      payout: 'manual_outside_only',
    },
  })
  return {
    ok: true,
    id: next.id,
    status: 'paid_outside',
    autoPayout: false,
    payout: 'manual_outside_only',
  }
}

export function readDemoSchoolReferralAudit(
  prizeId?: string,
): SchoolReferralAuditEntry[] {
  const rows = readJson<SchoolReferralAuditEntry[]>(AUDIT_KEY, [])
  if (!prizeId) return rows
  return rows.filter((row) => row.prizeId === prizeId)
}

export function clearDemoSchoolReferralPrizes(): void {
  writePrizes([])
  writeJson(AUDIT_KEY, [])
}

/**
 * Demo helper: submit contact with Empfehler → advance to contract →
 * optionally mark payment. Used by tests / Preview QA.
 */
export function seedDemoSchoolReferralScenario(options?: {
  withPayment?: boolean
  referrerDisplay?: string
}): {
  contactId: string
  prize: SchoolReferralPrize | null
} {
  const submitted = submitDemoSchoolContact({
    schoolName: 'Empfehlungs-Gymnasium',
    schoolType: 'Gymnasium',
    address: 'Schulstraße 1, 20095 Hamburg',
    contactName: 'Lehrerin Beispiel',
    phone: '+49 40 111111',
    email: 'leitung@empfehlung.schule',
    referrerNote: options?.referrerDisplay ?? 'Kollege Referent',
  })
  if (!submitted.ok) {
    return { contactId: '', prize: null }
  }
  for (const status of [
    'kontaktiert',
    'in_verhandlung',
    'vertrag_abgeschlossen',
  ] as const) {
    updateDemoSchoolContactStatus({ id: submitted.id, status })
  }
  const prize = ensureDemoSchoolReferralPrize({
    schoolContactId: submitted.id,
    schoolName: 'Empfehlungs-Gymnasium',
    contactStatus: 'vertrag_abgeschlossen',
    referrerDisplay: options?.referrerDisplay ?? 'Kollege Referent',
  })
  if (options?.withPayment && prize) {
    markDemoSchoolReferralPayment({ id: prize.id, confirmed: true })
  }
  return {
    contactId: submitted.id,
    prize: listDemoSchoolReferralPrizes().find(
      (row) => row.schoolContactId === submitted.id,
    ) ?? null,
  }
}
