/** School referral prize statuses — payout is never automatic. */
export type SchoolReferralPrizeStatus =
  | 'pending'
  | 'eligible'
  | 'approved'
  | 'rejected'
  | 'paid_outside'

export const SCHOOL_REFERRAL_PRIZE_STATUSES: readonly SchoolReferralPrizeStatus[] =
  ['pending', 'eligible', 'approved', 'rejected', 'paid_outside'] as const

/** Fixed product rule: €100.00 brutto. */
export const SCHOOL_REFERRAL_PRIZE_AMOUNT_CENTS = 10_000
export const SCHOOL_REFERRAL_PRIZE_CURRENCY = 'EUR' as const
export const SCHOOL_REFERRAL_PRIZE_GROSS = true
/** Explicit product rule — never auto-pay. */
export const SCHOOL_REFERRAL_AUTO_PAYOUT = false

export interface SchoolReferralPrize {
  id: string
  schoolContactId: string
  schoolName: string
  contactStatus: string
  referrerDisplay: string
  referrerEmail: string | null
  referrerUserId: string | null
  prizeAmountCents: number
  prizeCurrency: 'EUR'
  prizeGross: true
  paymentConfirmed: boolean
  paymentConfirmedAt: string | null
  paymentConfirmedBy: string | null
  paymentNote: string | null
  status: SchoolReferralPrizeStatus
  approvedAt: string | null
  approvedBy: string | null
  approvalNote: string | null
  rejectedAt: string | null
  rejectedBy: string | null
  rejectionNote: string | null
  paidOutsideAt: string | null
  paidOutsideBy: string | null
  paidOutsideNote: string | null
  createdAt: string
  updatedAt: string
}

export interface SchoolReferralAuditEntry {
  id: string
  prizeId: string | null
  schoolContactId: string | null
  eventType: string
  actorUserId: string | null
  details: Record<string, unknown>
  createdAt: string
}

export type MarkSchoolReferralPaymentResult =
  | {
      ok: true
      id: string
      paymentConfirmed: boolean
      status: SchoolReferralPrizeStatus
      autoPayout: false
    }
  | {
      ok: false
      reason:
        | 'not_authenticated'
        | 'forbidden'
        | 'not_found'
        | 'terminal_status'
        | 'client_missing'
        | 'rpc_unavailable'
      status?: SchoolReferralPrizeStatus
    }

export type ApproveSchoolReferralPrizeResult =
  | {
      ok: true
      id: string
      status: 'approved'
      prizeAmountCents: number
      prizeGross: true
      autoPayout: false
      payout: 'manual_outside_only'
    }
  | {
      ok: false
      reason:
        | 'not_authenticated'
        | 'forbidden'
        | 'not_found'
        | 'terminal_status'
        | 'not_eligible'
        | 'client_missing'
        | 'rpc_unavailable'
      status?: SchoolReferralPrizeStatus
      paymentConfirmed?: boolean
    }

export type RejectSchoolReferralPrizeResult =
  | {
      ok: true
      id: string
      status: 'rejected'
      autoPayout: false
    }
  | {
      ok: false
      reason:
        | 'not_authenticated'
        | 'forbidden'
        | 'not_found'
        | 'terminal_status'
        | 'client_missing'
        | 'rpc_unavailable'
      status?: SchoolReferralPrizeStatus
    }

export type MarkSchoolReferralPaidOutsideResult =
  | {
      ok: true
      id: string
      status: 'paid_outside'
      autoPayout: false
      payout: 'manual_outside_only'
    }
  | {
      ok: false
      reason:
        | 'not_authenticated'
        | 'forbidden'
        | 'not_found'
        | 'not_approved'
        | 'client_missing'
        | 'rpc_unavailable'
      status?: SchoolReferralPrizeStatus
    }
