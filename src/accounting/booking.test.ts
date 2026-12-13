import { describe, expect, it } from 'vitest'
import { chartOfAccounts } from '../data/chart-of-accounts'
import {
  bookingLineToJournalLine,
  sameBookingLineSet,
  validateBookingLines,
} from './booking'
import { compoundIssues } from '../abschluss/training/postEntry'
import { validateJournalEntry } from './validateEntry'

describe('validateBookingLines', () => {
  it('akzeptiert einen ausgeglichenen zweizeiligen Satz in Soll/Haben', () => {
    const result = validateBookingLines(
      [
        { accountNumber: '280', amountCents: 50_000, side: 'soll' },
        { accountNumber: '43', amountCents: 50_000, side: 'haben' },
      ],
      chartOfAccounts,
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.debitCents).toBe(50_000)
    expect(result.creditCents).toBe(50_000)
    expect(result.lines).toEqual([
      { accountNumber: '280', debitCents: 50_000, creditCents: 0 },
      { accountNumber: '43', debitCents: 0, creditCents: 50_000 },
    ])
  })

  it('akzeptiert debit|credit als Seite', () => {
    const result = validateBookingLines(
      [
        { accountNumber: '608', amountCents: 10_000, side: 'debit' },
        { accountNumber: '44', amountCents: 10_000, side: 'credit' },
      ],
      chartOfAccounts,
    )
    expect(result.ok).toBe(true)
  })

  it('lehnt ungleiche Soll- und Habensummen ab', () => {
    const result = validateBookingLines(
      [
        { accountNumber: '280', amountCents: 50_000, side: 'soll' },
        { accountNumber: '43', amountCents: 40_000, side: 'haben' },
      ],
      chartOfAccounts,
    )
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.issues.some((issue) => issue.field === 'balance')).toBe(true)
  })

  it('akzeptiert mehrzeilige ausgeglichene Sätze', () => {
    const result = validateBookingLines(
      [
        { accountNumber: '608', amountCents: 10_000, side: 'soll' },
        { accountNumber: '260', amountCents: 1_900, side: 'soll' },
        { accountNumber: '44', amountCents: 11_900, side: 'haben' },
      ],
      chartOfAccounts,
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.lines).toHaveLength(3)
    expect(compoundIssues(result.lines)).toEqual([])
  })

  it('lehnt unbekannte Konten ab', () => {
    const result = validateBookingLines(
      [
        { accountNumber: '9999', amountCents: 100, side: 'soll' },
        { accountNumber: '280', amountCents: 100, side: 'haben' },
      ],
      chartOfAccounts,
    )
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.issues.some((issue) => issue.field === 'account')).toBe(true)
  })

  it('lehnt ungültige Beträge ab', () => {
    const zero = validateBookingLines(
      [
        { accountNumber: '280', amountCents: 0, side: 'soll' },
        { accountNumber: '43', amountCents: 0, side: 'haben' },
      ],
      chartOfAccounts,
    )
    expect(zero.ok).toBe(false)

    const fraction = validateBookingLines(
      [
        { accountNumber: '280', amountCents: 10.5, side: 'soll' },
        { accountNumber: '43', amountCents: 10.5, side: 'haben' },
      ],
      chartOfAccounts,
    )
    expect(fraction.ok).toBe(false)

    const negativeJournal = validateBookingLines(
      [
        { accountNumber: '280', debitCents: -100, creditCents: 0 },
        { accountNumber: '43', debitCents: 0, creditCents: 100 },
      ],
      chartOfAccounts,
    )
    expect(negativeJournal.ok).toBe(false)
  })

  it('lehnt ungültige oder doppelte Seiten ab', () => {
    const badSide = validateBookingLines(
      [
        { accountNumber: '280', amountCents: 100, side: 'links' as 'soll' },
        { accountNumber: '43', amountCents: 100, side: 'haben' },
      ],
      chartOfAccounts,
    )
    expect(badSide.ok).toBe(false)
    if (!badSide.ok) {
      expect(badSide.issues.some((issue) => issue.field === 'side')).toBe(true)
    }

    const bothSides = validateBookingLines(
      [
        { accountNumber: '280', debitCents: 100, creditCents: 100 },
        { accountNumber: '43', debitCents: 0, creditCents: 100 },
      ],
      chartOfAccounts,
    )
    expect(bothSides.ok).toBe(false)
  })

  it('hält vertauschtes Soll und Haben für eine andere Buchung', () => {
    const given = validateBookingLines(
      [
        { accountNumber: '43', amountCents: 50_000, side: 'soll' },
        { accountNumber: '280', amountCents: 50_000, side: 'haben' },
      ],
      chartOfAccounts,
    )
    expect(given.ok).toBe(true)
    if (!given.ok) return
    expect(
      sameBookingLineSet(given.bookingLines, [
        { accountNumber: '280', amountCents: 50_000, side: 'soll' },
        { accountNumber: '43', amountCents: 50_000, side: 'haben' },
      ]),
    ).toBe(false)
  })

  it('nutzt dieselbe Zeilenprüfung in validateJournalEntry', () => {
    const header = validateJournalEntry(
      {
        date: '2026-10-09',
        documentNumber: 'ER-LINE',
        description: 'Wareneinkauf über Zeilenprüfung',
        debitAccount: '608',
        creditAccount: '44',
        netAmountCents: 10_000,
        vatRate: 19,
      },
      chartOfAccounts,
    )
    expect(header.ok).toBe(true)
    if (!header.ok) return
    const lines = validateBookingLines(header.entry.lines, chartOfAccounts)
    expect(lines.ok).toBe(true)
    expect(compoundIssues(header.entry.lines)).toEqual([])
  })

  it('wandelt kanonische Zeilen in Journalzeilen', () => {
    expect(bookingLineToJournalLine({ accountNumber: '670', amountCents: 200, side: 'soll' })).toEqual({
      accountNumber: '670',
      debitCents: 200,
      creditCents: 0,
    })
  })
})
