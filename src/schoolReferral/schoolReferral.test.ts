import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  clearDemoSchoolContacts,
  setDemoSchoolContactAdmin,
  setDemoSchoolContactStorage,
  submitDemoSchoolContact,
  updateDemoSchoolContactStatus,
} from '../schoolContact'
import {
  SCHOOL_REFERRAL_AUTO_PAYOUT,
  SCHOOL_REFERRAL_NO_AUTO_PAYOUT_NOTE,
  SCHOOL_REFERRAL_PRIZE_AMOUNT_CENTS,
  SCHOOL_REFERRAL_PRIZE_COPY,
  SCHOOL_REFERRAL_PRIZE_GROSS,
  approveDemoSchoolReferralPrize,
  assertFixedPrizeRules,
  canApprovePrize,
  clearDemoSchoolReferralPrizes,
  computePrizeStatus,
  formatPrizeAmountDe,
  isMediationAndContractComplete,
  listDemoSchoolReferralPrizes,
  markDemoSchoolReferralPaidOutside,
  markDemoSchoolReferralPayment,
  prizeStatusLabel,
  readDemoSchoolReferralAudit,
  rejectDemoSchoolReferralPrize,
  seedDemoSchoolReferralScenario,
  setDemoSchoolReferralStorage,
} from './index'

function createMemoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear() {
      map.clear()
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null
    },
    key(index: number) {
      return [...map.keys()][index] ?? null
    },
    removeItem(key: string) {
      map.delete(key)
    },
    setItem(key: string, value: string) {
      map.set(key, value)
    },
  }
}

describe('school referral prize rules', () => {
  it('locks €100 brutto and forbids automatic payout', () => {
    expect(SCHOOL_REFERRAL_PRIZE_AMOUNT_CENTS).toBe(10_000)
    expect(SCHOOL_REFERRAL_PRIZE_GROSS).toBe(true)
    expect(SCHOOL_REFERRAL_AUTO_PAYOUT).toBe(false)
    expect(
      assertFixedPrizeRules({
        amountCents: 10_000,
        gross: true,
        autoPayout: false,
      }),
    ).toBe(true)
    expect(
      assertFixedPrizeRules({
        amountCents: 10_000,
        gross: true,
        autoPayout: true,
      }),
    ).toBe(false)
    expect(formatPrizeAmountDe()).toContain('100')
    expect(SCHOOL_REFERRAL_PRIZE_COPY.toLowerCase()).toContain('brutto')
    expect(SCHOOL_REFERRAL_NO_AUTO_PAYOUT_NOTE.toLowerCase()).toContain(
      'keine automatische auszahlung',
    )
  })

  it('requires Vertrag abgeschlossen + payment for eligibility', () => {
    expect(isMediationAndContractComplete('in_verhandlung')).toBe(false)
    expect(isMediationAndContractComplete('vertrag_abgeschlossen')).toBe(true)

    expect(
      computePrizeStatus({
        contactStatus: 'vertrag_abgeschlossen',
        paymentConfirmed: false,
        currentStatus: 'pending',
      }),
    ).toBe('pending')

    expect(
      computePrizeStatus({
        contactStatus: 'vertrag_abgeschlossen',
        paymentConfirmed: true,
        currentStatus: 'pending',
      }),
    ).toBe('eligible')

    expect(
      canApprovePrize({
        contactStatus: 'vertrag_abgeschlossen',
        paymentConfirmed: true,
        status: 'eligible',
      }),
    ).toEqual({ ok: true })

    expect(
      canApprovePrize({
        contactStatus: 'vertrag_abgeschlossen',
        paymentConfirmed: false,
        status: 'pending',
      }),
    ).toEqual({ ok: false, reason: 'not_eligible' })

    expect(prizeStatusLabel('approved')).toContain('manuell')
  })
})

describe('demo school referral pipeline', () => {
  beforeEach(() => {
    const storage = createMemoryStorage()
    setDemoSchoolContactStorage(storage)
    setDemoSchoolReferralStorage(storage)
    clearDemoSchoolContacts()
    clearDemoSchoolReferralPrizes()
    setDemoSchoolContactAdmin(true)
  })

  afterEach(() => {
    setDemoSchoolContactStorage(null)
    setDemoSchoolReferralStorage(null)
  })

  it('creates a pending prize from Empfehler and stays non-eligible without payment', () => {
    const submitted = submitDemoSchoolContact({
      schoolName: 'Nordlicht Schule',
      schoolType: 'Gymnasium',
      address: 'Hafen 1',
      contactName: 'Anna',
      phone: '+49 40 1',
      email: 'anna@schule.test',
      referrerNote: 'Lehrer Müller',
    })
    expect(submitted.ok).toBe(true)
    if (!submitted.ok) return

    updateDemoSchoolContactStatus({
      id: submitted.id,
      status: 'vertrag_abgeschlossen',
    })

    const prizes = listDemoSchoolReferralPrizes()
    expect(prizes).toHaveLength(1)
    expect(prizes[0]?.referrerDisplay).toBe('Lehrer Müller')
    expect(prizes[0]?.prizeAmountCents).toBe(10_000)
    expect(prizes[0]?.prizeGross).toBe(true)
    expect(prizes[0]?.status).toBe('pending')
    expect(prizes[0]?.paymentConfirmed).toBe(false)

    const blocked = approveDemoSchoolReferralPrize({ id: prizes[0]!.id })
    expect(blocked.ok).toBe(false)
    if (!blocked.ok) expect(blocked.reason).toBe('not_eligible')
  })

  it('allows admin approve only after contract + payment, without auto payout', () => {
    const seeded = seedDemoSchoolReferralScenario({ withPayment: true })
    expect(seeded.prize?.status).toBe('eligible')

    const approved = approveDemoSchoolReferralPrize({
      id: seeded.prize!.id,
      note: 'Freigabe nach Prüfung',
      actorUserId: 'admin-1',
    })
    expect(approved).toEqual({
      ok: true,
      id: seeded.prize!.id,
      status: 'approved',
      prizeAmountCents: 10_000,
      prizeGross: true,
      autoPayout: false,
      payout: 'manual_outside_only',
    })

    const listed = listDemoSchoolReferralPrizes().find(
      (row) => row.id === seeded.prize!.id,
    )
    expect(listed?.status).toBe('approved')
    expect(listed?.approvalNote).toBe('Freigabe nach Prüfung')

    const audit = readDemoSchoolReferralAudit(seeded.prize!.id)
    expect(audit.some((entry) => entry.eventType === 'prize_approved')).toBe(
      true,
    )
    expect(
      audit.find((entry) => entry.eventType === 'prize_approved')?.details
        .auto_payout,
    ).toBe(false)

    const paid = markDemoSchoolReferralPaidOutside({
      id: seeded.prize!.id,
      note: 'Überweisung SEPA',
    })
    expect(paid.ok).toBe(true)
    if (paid.ok) {
      expect(paid.autoPayout).toBe(false)
      expect(paid.payout).toBe('manual_outside_only')
    }
  })

  it('rejects approve before payment and supports reject path', () => {
    const seeded = seedDemoSchoolReferralScenario({ withPayment: false })
    expect(seeded.prize?.status).toBe('pending')

    const early = approveDemoSchoolReferralPrize({ id: seeded.prize!.id })
    expect(early.ok).toBe(false)

    const marked = markDemoSchoolReferralPayment({
      id: seeded.prize!.id,
      confirmed: true,
    })
    expect(marked.ok).toBe(true)
    if (marked.ok) {
      expect(marked.status).toBe('eligible')
      expect(marked.autoPayout).toBe(false)
    }

    const rejected = rejectDemoSchoolReferralPrize({
      id: seeded.prize!.id,
      note: 'Doppelte Empfehlung',
    })
    expect(rejected.ok).toBe(true)
    if (rejected.ok) expect(rejected.autoPayout).toBe(false)

    const again = approveDemoSchoolReferralPrize({ id: seeded.prize!.id })
    expect(again.ok).toBe(false)
    if (!again.ok) expect(again.reason).toBe('terminal_status')
  })

  it('does not create a prize without Empfehler', () => {
    const submitted = submitDemoSchoolContact({
      schoolName: 'Ohne Empfehler',
      schoolType: 'Realschule',
      address: 'Weg 2',
      contactName: 'Bert',
      phone: '+49 40 2',
      email: 'bert@schule.test',
    })
    expect(submitted.ok).toBe(true)
    expect(listDemoSchoolReferralPrizes()).toHaveLength(0)
  })
})
