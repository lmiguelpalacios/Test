import { describe, expect, it } from 'vitest'
import type { BookingLine } from '../../accounting/booking'
import { calculateTaxCents } from '../../accounting/vat'
import { diagnoseBookingLines } from '../diagnosis'
import {
  buildProgressiveHints,
  getHintStep,
  hintStepPlainText,
  textLeaksSolutionKey,
} from './index'

function line(
  accountNumber: string,
  side: 'soll' | 'haben',
  amountCents: number,
): BookingLine {
  return { accountNumber, side, amountCents }
}

const net = 10_000
const tax19 = calculateTaxCents(net, 19)
const gross19 = net + tax19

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
  amountKind: 'ohne USt' as const,
  relevantAccounts: ['630', '280'],
}

function hintsFor(
  actual: BookingLine[],
  expected: BookingLine[],
  context: typeof ctxMit | typeof ctxOhne,
) {
  const diagnosis = diagnoseBookingLines({ actual, expected, context })
  return buildProgressiveHints({
    diagnosis,
    expected,
    context,
    exerciseTitle: 'Testaufgabe',
  })
}

describe('buildProgressiveHints', () => {
  it('returns three levels with increasing specificity', () => {
    const actual = [
      line('630', 'haben', net),
      line('280', 'soll', net),
    ]
    const hints = hintsFor(actual, expectedOhne, ctxOhne)
    expect(hints.levels[1].level).toBe(1)
    expect(hints.levels[2].level).toBe(2)
    expect(hints.levels[3].level).toBe(3)
    expect(hints.levels[3].solution.lines).toHaveLength(2)
  })

  it('level 1 never leaks expected account numbers, amounts, or Soll/Haben', () => {
    const cases: { actual: BookingLine[]; expected: BookingLine[]; ctx: typeof ctxMit | typeof ctxOhne }[] = [
      {
        actual: expectedOhne.map((item) => ({
          ...item,
          side: item.side === 'soll' ? ('haben' as const) : ('soll' as const),
        })),
        expected: expectedOhne,
        ctx: ctxOhne,
      },
      {
        actual: [line('640', 'soll', net), line('280', 'haben', net)],
        expected: expectedOhne,
        ctx: ctxOhne,
      },
      {
        actual: [line('630', 'soll', 9_000), line('280', 'haben', 9_000)],
        expected: expectedOhne,
        ctx: ctxOhne,
      },
      {
        actual: [line('630', 'soll', net), line('280', 'haben', gross19)],
        expected: expectedMit,
        ctx: ctxMit,
      },
      {
        actual: [
          line('630', 'soll', net),
          line('260', 'soll', calculateTaxCents(net, 7)),
          line('280', 'haben', net + calculateTaxCents(net, 7)),
        ],
        expected: expectedMit,
        ctx: ctxMit,
      },
      {
        actual: [
          line('630', 'soll', net),
          line('260', 'soll', tax19),
          line('280', 'haben', net),
        ],
        expected: expectedMit,
        ctx: ctxMit,
      },
      {
        actual: [line('100', 'soll', 1_234), line('200', 'haben', 5_678)],
        expected: expectedMit,
        ctx: ctxMit,
      },
    ]

    for (const testCase of cases) {
      const hints = hintsFor(testCase.actual, testCase.expected, testCase.ctx)
      const plain = hintStepPlainText(hints.levels[1])
      expect(textLeaksSolutionKey(plain, testCase.expected)).toBe(false)
      for (const expectedLine of testCase.expected) {
        expect(plain).not.toContain(expectedLine.accountNumber)
      }
    }
  })

  it('level 2 may name accounts but level 1 still stays leak-free on the same build', () => {
    const actual = [line('640', 'soll', net), line('280', 'haben', net)]
    const hints = hintsFor(actual, expectedOhne, ctxOhne)
    const l1 = hintStepPlainText(hints.levels[1])
    const l2 = hintStepPlainText(hints.levels[2])
    expect(textLeaksSolutionKey(l1, expectedOhne)).toBe(false)
    expect(l2).toContain('630')
    expect(l1).not.toContain('630')
  })

  it('level 3 includes full solution lines with explanations', () => {
    const actual = [line('630', 'soll', net), line('280', 'haben', net)]
    const hints = hintsFor(actual, expectedMit, ctxMit)
    const step3 = getHintStep(hints, 3)
    expect('solution' in step3).toBe(true)
    if (!('solution' in step3)) return
    expect(step3.solution.lines).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          accountNumber: '630',
          side: 'soll',
          amountCents: net,
        }),
        expect.objectContaining({
          accountNumber: '260',
          side: 'soll',
          amountCents: tax19,
        }),
        expect.objectContaining({
          accountNumber: '280',
          side: 'haben',
          amountCents: gross19,
        }),
      ]),
    )
    for (const solutionLine of step3.solution.lines) {
      expect(solutionLine.explanation.length).toBeGreaterThan(10)
      expect(solutionLine.explanation).toContain(solutionLine.accountNumber)
    }
  })

  it('focusKinds reflect diagnosis (side swap)', () => {
    const actual = expectedOhne.map((item) => ({
      ...item,
      side: item.side === 'soll' ? ('haben' as const) : ('soll' as const),
    }))
    const hints = hintsFor(actual, expectedOhne, ctxOhne)
    expect(hints.focusKinds).toContain('side_swap')
    expect(hints.levels[1].bullets.some((b) => /Seite/i.test(b))).toBe(true)
  })

  it('does not put solution amounts into level-2 body as formatted cents dump of every line', () => {
    // Level 2 may mention accounts and coaching, but the full amount key is level 3.
    const actual = [line('630', 'soll', net), line('280', 'haben', net)]
    const hints = hintsFor(actual, expectedMit, ctxMit)
    const l2 = hintStepPlainText(hints.levels[2])
    // Missing VAT should be concrete without listing every solution amount.
    expect(l2.toLowerCase()).toMatch(/ust|steuer/i)
    const allAmounts = expectedMit.map((item) =>
      (item.amountCents / 100).toFixed(2).replace('.', ','),
    )
    const amountHits = allAmounts.filter((token) => l2.includes(token)).length
    expect(amountHits).toBeLessThan(allAmounts.length)
  })
})
