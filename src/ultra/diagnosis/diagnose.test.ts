import { describe, expect, it } from 'vitest'
import type { BookingLine } from '../../accounting/booking'
import { calculateTaxCents } from '../../accounting/vat'
import { diagnoseBookingLines } from './diagnose'

function line(
  accountNumber: string,
  side: 'soll' | 'haben',
  amountCents: number,
): BookingLine {
  return { accountNumber, side, amountCents }
}

const net = 10_000
const tax19 = calculateTaxCents(net, 19)
const tax7 = calculateTaxCents(net, 7)
const gross19 = net + tax19

/** Expense + Vorsteuer + Bank (mit USt). */
const expectedMit: BookingLine[] = [
  line('630', 'soll', net),
  line('260', 'soll', tax19),
  line('280', 'haben', gross19),
]

const ctxMit = {
  netCents: net,
  vatRate: 19 as const,
  amountKind: 'netto' as const,
  relevantAccounts: ['630', '260', '280'],
}

const expectedOhne: BookingLine[] = [
  line('630', 'soll', net),
  line('280', 'haben', net),
]

const ctxOhne = {
  netCents: net,
  vatRate: 0 as const,
  amountKind: 'aufgabenbetrag' as const,
  relevantAccounts: ['630', '280'],
}

describe('diagnoseBookingLines', () => {
  it('awards full credit on exact match (order-independent)', () => {
    const actual = [expectedMit[2]!, expectedMit[0]!, expectedMit[1]!]
    const result = diagnoseBookingLines({
      actual,
      expected: expectedMit,
      context: ctxMit,
    })
    expect(result.fullyCorrect).toBe(true)
    expect(result.score).toBe(result.maxPoints)
    expect(result.findings.every((item) => item.kind === 'match')).toBe(true)
  })

  it('detects full Soll/Haben swap with partial credit', () => {
    const actual = expectedOhne.map((item) => ({
      ...item,
      side: item.side === 'soll' ? ('haben' as const) : ('soll' as const),
    }))
    const result = diagnoseBookingLines({
      actual,
      expected: expectedOhne,
      context: ctxOhne,
    })
    expect(result.fullyCorrect).toBe(false)
    expect(result.findings.some((item) => item.kind === 'side_swap')).toBe(true)
    expect(result.score).toBeGreaterThan(0)
    expect(result.score).toBeLessThan(result.maxPoints)
  })

  it('detects single-line Soll/Haben swap', () => {
    const actual = [
      line('630', 'haben', net),
      line('280', 'haben', net),
    ]
    // unbalanced student input is still diagnosable structurally
    const result = diagnoseBookingLines({
      actual: [line('630', 'haben', net), line('280', 'haben', net)],
      expected: expectedOhne,
      context: ctxOhne,
    })
    // 630 side swap unique; 280 exact match
    expect(result.findings.some((item) => item.kind === 'side_swap')).toBe(true)
    expect(result.findings.some((item) => item.kind === 'match')).toBe(true)
    void actual
  })

  it('detects wrong account when side and amount uniquely match', () => {
    const actual = [line('640', 'soll', net), line('280', 'haben', net)]
    const result = diagnoseBookingLines({
      actual,
      expected: expectedOhne,
      context: ctxOhne,
    })
    expect(result.findings.some((item) => item.kind === 'wrong_account')).toBe(
      true,
    )
    const wrong = result.findings.find((item) => item.kind === 'wrong_account')
    expect(wrong?.message).toContain('640')
    expect(wrong?.message).toContain('630')
  })

  it('detects wrong amount', () => {
    const actual = [line('630', 'soll', 9_000), line('280', 'haben', 9_000)]
    const result = diagnoseBookingLines({
      actual,
      expected: expectedOhne,
      context: ctxOhne,
    })
    expect(result.findings.filter((item) => item.kind === 'wrong_amount').length).toBe(
      2,
    )
    expect(result.score).toBeGreaterThan(0)
  })

  it('detects missing and extra lines', () => {
    const actual = [line('630', 'soll', net), line('280', 'haben', net)]
    const result = diagnoseBookingLines({
      actual,
      expected: expectedMit,
      context: ctxMit,
    })
    expect(result.findings.some((item) => item.kind === 'match')).toBe(true)
    expect(result.findings.some((item) => item.kind === 'missing_vat')).toBe(
      true,
    )
    // Bank amount wrong (net vs gross) should be net_gross or wrong_amount
    expect(
      result.findings.some(
        (item) =>
          item.kind === 'net_gross_mixup' ||
          item.kind === 'wrong_amount' ||
          item.kind === 'extra_line',
      ),
    ).toBe(true)
  })

  it('detects missing USt line', () => {
    const actual = [
      line('630', 'soll', net),
      line('280', 'haben', gross19),
    ]
    const result = diagnoseBookingLines({
      actual,
      expected: expectedMit,
      context: ctxMit,
    })
    expect(result.findings.some((item) => item.kind === 'missing_vat')).toBe(
      true,
    )
    expect(result.findings.some((item) => item.kind === 'match')).toBe(true)
  })

  it('detects wrong USt rate (7 % instead of 19 %)', () => {
    const actual = [
      line('630', 'soll', net),
      line('260', 'soll', tax7),
      line('280', 'haben', net + tax7),
    ]
    const result = diagnoseBookingLines({
      actual,
      expected: expectedMit,
      context: ctxMit,
    })
    expect(result.findings.some((item) => item.kind === 'wrong_vat_rate')).toBe(
      true,
    )
  })

  it('detects net/gross mix-up on Gegenkonto', () => {
    const actual = [
      line('630', 'soll', net),
      line('260', 'soll', tax19),
      line('280', 'haben', net),
    ]
    const result = diagnoseBookingLines({
      actual,
      expected: expectedMit,
      context: ctxMit,
    })
    expect(result.findings.some((item) => item.kind === 'net_gross_mixup')).toBe(
      true,
    )
  })

  it('does not invent a specific cause when structure is ambiguous', () => {
    const actual = [
      line('100', 'soll', 1_234),
      line('200', 'haben', 5_678),
    ]
    const result = diagnoseBookingLines({
      actual,
      expected: expectedMit,
      context: ctxMit,
    })
    expect(result.findings.some((item) => item.kind === 'unclear')).toBe(true)
    expect(result.findings.every((item) => item.kind !== 'wrong_account')).toBe(
      true,
    )
    expect(result.findings.every((item) => item.kind !== 'side_swap')).toBe(
      true,
    )
    expect(result.score).toBe(0)
  })

  it('leaves competing cross-kind assignments unclear', () => {
    const expected = [line('630', 'soll', 10_000), line('640', 'soll', 12_000)]
    const actual = [line('640', 'soll', 10_000)]
    const result = diagnoseBookingLines({
      actual,
      expected,
      context: {
        netCents: 10_000,
        vatRate: 0,
        amountKind: 'aufgabenbetrag',
        relevantAccounts: ['630', '640'],
      },
    })
    expect(result.fullyCorrect).toBe(false)
    expect(result.findings.some((item) => item.kind === 'unclear')).toBe(true)
    expect(result.findings.every((item) => item.kind !== 'wrong_account')).toBe(
      true,
    )
    expect(result.findings.every((item) => item.kind !== 'wrong_amount')).toBe(
      true,
    )
    expect(result.findings.some((item) => item.kind === 'missing_line')).toBe(
      true,
    )
    expect(result.findings.some((item) => item.kind === 'extra_line')).toBe(true)
    expect(result.score).toBeGreaterThanOrEqual(0)
    expect(result.score).toBeLessThan(result.maxPoints)
  })

  it('never awards full points when an extra line is present', () => {
    const actual = [
      ...expectedOhne,
      line('280', 'soll', 500),
    ]
    const result = diagnoseBookingLines({
      actual,
      expected: expectedOhne,
      context: ctxOhne,
    })
    expect(result.fullyCorrect).toBe(false)
    expect(result.score).toBeLessThan(result.maxPoints)
    expect(result.score).toBeGreaterThanOrEqual(0)
    expect(result.findings.some((item) => item.kind === 'extra_line')).toBe(true)
    expect(result.findings.filter((item) => item.kind === 'match').length).toBe(
      expectedOhne.length,
    )
  })

  it('never suggests accounts outside the expected key as correct', () => {
    const actual = [line('999', 'soll', net), line('280', 'haben', net)]
    const result = diagnoseBookingLines({
      actual,
      expected: expectedOhne,
      context: ctxOhne,
    })
    const wrong = result.findings.find((item) => item.kind === 'wrong_account')
    if (wrong) {
      expect(wrong.accountNumber).toBe('630')
      expect(wrong.message).toContain('630')
    }
    for (const item of result.findings) {
      if (item.kind === 'wrong_account' || item.kind === 'missing_line') {
        expect(ctxOhne.relevantAccounts).toContain(item.accountNumber)
      }
    }
  })
})
