import type { SchoolContactStatus } from '../schoolContact/types'
import {
  SCHOOL_REFERRAL_AUTO_PAYOUT,
  SCHOOL_REFERRAL_PRIZE_AMOUNT_CENTS,
  SCHOOL_REFERRAL_PRIZE_CURRENCY,
  SCHOOL_REFERRAL_PRIZE_GROSS,
  SCHOOL_REFERRAL_PRIZE_STATUSES,
  type SchoolReferralPrizeStatus,
} from './types'

export function isSchoolReferralPrizeStatus(
  value: unknown,
): value is SchoolReferralPrizeStatus {
  return (
    typeof value === 'string' &&
    (SCHOOL_REFERRAL_PRIZE_STATUSES as readonly string[]).includes(value)
  )
}

export function prizeStatusLabel(status: SchoolReferralPrizeStatus): string {
  switch (status) {
    case 'pending':
      return 'Ausstehend'
    case 'eligible':
      return 'Freigabefähig'
    case 'approved':
      return 'Freigegeben (manuell)'
    case 'rejected':
      return 'Abgelehnt'
    case 'paid_outside':
      return 'Außerhalb ausgezahlt'
  }
}

/** Successful mediation + contract = school contact reached Vertrag abgeschlossen. */
export function isMediationAndContractComplete(
  contactStatus: SchoolContactStatus | string,
): boolean {
  return contactStatus === 'vertrag_abgeschlossen'
}

/**
 * Pure eligibility — mirrors SQL `_school_referral_refresh_eligibility`.
 * Prize becomes eligible only after mediation+contract+payment.
 * Does not approve and never pays out.
 */
export function computePrizeStatus(options: {
  contactStatus: SchoolContactStatus | string
  paymentConfirmed: boolean
  currentStatus: SchoolReferralPrizeStatus
}): SchoolReferralPrizeStatus {
  const { contactStatus, paymentConfirmed, currentStatus } = options
  if (
    currentStatus === 'approved' ||
    currentStatus === 'rejected' ||
    currentStatus === 'paid_outside'
  ) {
    return currentStatus
  }
  if (
    isMediationAndContractComplete(contactStatus) &&
    paymentConfirmed === true
  ) {
    return 'eligible'
  }
  return 'pending'
}

/** Approve gate — admin only; never implies payout. */
export function canApprovePrize(options: {
  contactStatus: SchoolContactStatus | string
  paymentConfirmed: boolean
  status: SchoolReferralPrizeStatus
}): { ok: true } | { ok: false; reason: 'not_eligible' | 'terminal_status' } {
  if (
    options.status === 'approved' ||
    options.status === 'rejected' ||
    options.status === 'paid_outside'
  ) {
    return { ok: false, reason: 'terminal_status' }
  }
  const next = computePrizeStatus({
    contactStatus: options.contactStatus,
    paymentConfirmed: options.paymentConfirmed,
    currentStatus: options.status,
  })
  if (next !== 'eligible') {
    return { ok: false, reason: 'not_eligible' }
  }
  return { ok: true }
}

export function formatPrizeAmountDe(
  amountCents: number = SCHOOL_REFERRAL_PRIZE_AMOUNT_CENTS,
): string {
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: SCHOOL_REFERRAL_PRIZE_CURRENCY,
  }).format(amountCents / 100)
}

export const SCHOOL_REFERRAL_PRIZE_COPY =
  `${formatPrizeAmountDe()} brutto nach erfolgreicher Vermittlung, Vertrag und Zahlung — nur nach manueller Admin-Freigabe. Keine automatische Auszahlung.`

export const SCHOOL_REFERRAL_NO_AUTO_PAYOUT_NOTE =
  'Keine automatische Auszahlung. Freigabe dokumentiert nur die Prämie; Auszahlung erfolgt manuell außerhalb der Plattform.'

export function assertFixedPrizeRules(options: {
  amountCents: number
  gross: boolean
  autoPayout: boolean
}): boolean {
  return (
    options.amountCents === SCHOOL_REFERRAL_PRIZE_AMOUNT_CENTS &&
    options.gross === SCHOOL_REFERRAL_PRIZE_GROSS &&
    options.autoPayout === SCHOOL_REFERRAL_AUTO_PAYOUT
  )
}
