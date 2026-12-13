import type { Account, JournalLine } from '../types/accounting'
import { addCents, isBalanced } from './money'

/**
 * Zentrale Buchungszeile. Die Zeilenliste ist die Quelle der Wahrheit —
 * nicht die Kopfspalten Sollkonto/Habenkonto.
 *
 * `side` akzeptiert debit|credit und Soll|Haben; die kanonische Form ist soll|haben.
 */
export type BookingSideInput =
  | 'debit'
  | 'credit'
  | 'soll'
  | 'haben'
  | 'Soll'
  | 'Haben'
  | 'DEBIT'
  | 'CREDIT'

export type CanonicalBookingSide = 'soll' | 'haben'

export interface BookingLine {
  accountNumber: string
  amountCents: number
  side: CanonicalBookingSide
}

export type BookingLineInput =
  | BookingLine
  | {
      accountNumber: string
      amountCents: number
      side: BookingSideInput
    }
  | JournalLine
  | {
      accountNumber: string
      debitCents?: number
      creditCents?: number
      amountCents?: number
      side?: BookingSideInput
    }

export interface BookingIssue {
  field: 'lines' | 'account' | 'amount' | 'side' | 'balance' | 'general'
  message: string
  lineIndex?: number
}

export type BookingValidationResult =
  | {
      ok: true
      lines: JournalLine[]
      bookingLines: BookingLine[]
      debitCents: number
      creditCents: number
    }
  | { ok: false; issues: BookingIssue[] }

const SIDE_SOLL = new Set(['debit', 'soll'])
const SIDE_HABEN = new Set(['credit', 'haben'])

export function normalizeBookingSide(side: string | undefined): CanonicalBookingSide | null {
  if (!side) return null
  const key = side.trim().toLowerCase()
  if (SIDE_SOLL.has(key)) return 'soll'
  if (SIDE_HABEN.has(key)) return 'haben'
  return null
}

export function bookingLineKey(line: BookingLine): string {
  return `${line.accountNumber}|${line.side}|${line.amountCents}`
}

export function journalLinesToBookingLines(lines: JournalLine[]): BookingValidationResult {
  const bookingLines: BookingLine[] = []
  const issues: BookingIssue[] = []
  lines.forEach((line, lineIndex) => {
    const parsed = parseOneLine(line, lineIndex)
    if ('issue' in parsed) issues.push(parsed.issue)
    else bookingLines.push(parsed.line)
  })
  if (issues.length > 0) return { ok: false, issues }
  return {
    ok: true,
    lines: bookingLines.map(bookingLineToJournalLine),
    bookingLines,
    debitCents: addCents(
      ...bookingLines.filter((line) => line.side === 'soll').map((line) => line.amountCents),
    ),
    creditCents: addCents(
      ...bookingLines.filter((line) => line.side === 'haben').map((line) => line.amountCents),
    ),
  }
}

export function bookingLineToJournalLine(line: BookingLine): JournalLine {
  if (line.side === 'soll') {
    return { accountNumber: line.accountNumber, debitCents: line.amountCents, creditCents: 0 }
  }
  return { accountNumber: line.accountNumber, debitCents: 0, creditCents: line.amountCents }
}

export function sumBookingLines(lines: BookingLine[]): {
  debitCents: number
  creditCents: number
} {
  return {
    debitCents: addCents(
      ...lines.filter((line) => line.side === 'soll').map((line) => line.amountCents),
    ),
    creditCents: addCents(
      ...lines.filter((line) => line.side === 'haben').map((line) => line.amountCents),
    ),
  }
}

/**
 * Eine Prüfung für jede Zeilenliste: bekannte Konten, Betrag > 0,
 * genau eine Seite Soll oder Haben, mindestens zwei Zeilen, Sollsumme = Habensumme.
 */
export function validateBookingLines(
  lines: readonly BookingLineInput[],
  accounts: Account[],
): BookingValidationResult {
  const issues: BookingIssue[] = []
  const bookingLines: BookingLine[] = []
  const known = new Set(accounts.map((account) => account.number))

  if (lines.length < 2) {
    issues.push({
      field: 'lines',
      message: 'Eine Buchung braucht mindestens zwei Zeilen.',
    })
  }

  lines.forEach((raw, lineIndex) => {
    const parsed = parseOneLine(raw, lineIndex)
    if ('issue' in parsed) {
      issues.push(parsed.issue)
      return
    }
    const line = parsed.line
    if (!known.has(line.accountNumber)) {
      issues.push({
        field: 'account',
        lineIndex,
        message: `Konto ${line.accountNumber || '—'} fehlt im Kontenplan.`,
      })
    }
    bookingLines.push(line)
  })

  const totals = sumBookingLines(bookingLines)
  if (bookingLines.length === lines.length && !isBalanced(totals.debitCents, totals.creditCents)) {
    issues.push({
      field: 'balance',
      message: `Soll (${totals.debitCents}) und Haben (${totals.creditCents}) sind nicht ausgeglichen.`,
    })
  }

  if (issues.length > 0) return { ok: false, issues }

  return {
    ok: true,
    lines: bookingLines.map(bookingLineToJournalLine),
    bookingLines,
    debitCents: totals.debitCents,
    creditCents: totals.creditCents,
  }
}

function parseOneLine(
  raw: BookingLineInput,
  lineIndex: number,
): { line: BookingLine } | { issue: BookingIssue } {
  const accountNumber = String(raw.accountNumber ?? '').trim()
  if (!accountNumber) {
    return {
      issue: {
        field: 'account',
        lineIndex,
        message: `Zeile ${lineIndex + 1}: Kontonummer fehlt.`,
      },
    }
  }

  const hasSide = 'side' in raw && raw.side !== undefined && raw.side !== null
  const debitCents = 'debitCents' in raw ? raw.debitCents : undefined
  const creditCents = 'creditCents' in raw ? raw.creditCents : undefined
  const amountCents = 'amountCents' in raw ? raw.amountCents : undefined

  if (hasSide) {
    const side = normalizeBookingSide(String((raw as { side?: string }).side))
    if (!side) {
      return {
        issue: {
          field: 'side',
          lineIndex,
          message: `Zeile ${accountNumber}: Seite muss Soll oder Haben (debit|credit) sein.`,
        },
      }
    }
    if (!isPositiveCents(amountCents)) {
      return {
        issue: {
          field: 'amount',
          lineIndex,
          message: `Zeile ${accountNumber}: Betrag muss ganze Cent größer als 0 sein.`,
        },
      }
    }
    return { line: { accountNumber, amountCents: amountCents as number, side } }
  }

  if (debitCents === undefined && creditCents === undefined) {
    return {
      issue: {
        field: 'side',
        lineIndex,
        message: `Zeile ${accountNumber}: Soll oder Haben fehlt.`,
      },
    }
  }

  const debit = debitCents ?? 0
  const credit = creditCents ?? 0
  if (!Number.isInteger(debit) || !Number.isInteger(credit) || debit < 0 || credit < 0) {
    return {
      issue: {
        field: 'amount',
        lineIndex,
        message: `Zeile ${accountNumber}: Beträge müssen ganze Cent ≥ 0 sein.`,
      },
    }
  }
  if (debit > 0 && credit > 0) {
    return {
      issue: {
        field: 'side',
        lineIndex,
        message: `Zeile ${accountNumber}: nicht gleichzeitig Soll und Haben.`,
      },
    }
  }
  if (debit === 0 && credit === 0) {
    return {
      issue: {
        field: 'amount',
        lineIndex,
        message: `Zeile ${accountNumber}: Betrag fehlt.`,
      },
    }
  }
  if (debit > 0) {
    return { line: { accountNumber, amountCents: debit, side: 'soll' } }
  }
  return { line: { accountNumber, amountCents: credit, side: 'haben' } }
}

function isPositiveCents(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}

/** Multimenge der Zeilen: Reihenfolge egal, vertauschtes Soll/Haben falsch. */
export function sameBookingLineSet(
  actual: readonly BookingLine[],
  expected: readonly BookingLine[],
): boolean {
  if (actual.length !== expected.length) return false
  const remaining = expected.map(bookingLineKey)
  for (const line of actual) {
    const key = bookingLineKey(line)
    const index = remaining.indexOf(key)
    if (index < 0) return false
    remaining.splice(index, 1)
  }
  return remaining.length === 0
}
