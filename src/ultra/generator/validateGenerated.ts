import {
  validateBookingLines,
  type BookingLine,
  type BookingIssue,
} from '../../accounting/booking'
import { chartOfAccounts } from '../../data/chart-of-accounts'
import { isTaxLineAccount } from '../../accounting/vat'
import type { GeneratorEventKind, GeneratorVatCase } from './types'

export interface GeneratedValidation {
  ok: boolean
  issues: string[]
  bookingIssues: BookingIssue[]
}

/**
 * Validate a generated exercise before showing it.
 * - Phase-1 booking rules (accounts in Schulkontenrahmen, balance, ≥2 lines)
 * - ohne: no 260/480
 * - mit + purchase: Vorsteuer 260 only
 * - mit + sale: Umsatzsteuer 480 only
 * - mit: 260 and 480 together is illegal
 */
export function validateGeneratedExercise(
  lines: readonly BookingLine[],
  vatCase: GeneratorVatCase,
  eventKind: GeneratorEventKind,
): GeneratedValidation {
  const issues: string[] = []
  const booking = validateBookingLines(lines, chartOfAccounts)
  const bookingIssues = booking.ok ? [] : booking.issues

  if (!booking.ok) {
    for (const issue of booking.issues) {
      issues.push(issue.message)
    }
  }

  const accounts = lines.map((line) => line.accountNumber)
  const has260 = accounts.includes('260')
  const has480 = accounts.includes('480')
  const hasTax = accounts.some(isTaxLineAccount)

  if (vatCase === 'ohne' && hasTax) {
    issues.push(
      'Wenn die Umsatzsteuerbuchung nicht berücksichtigt wird, dürfen die Konten 260/480 nicht vorkommen.',
    )
  }

  if (vatCase === 'mit') {
    if (has260 && has480) {
      issues.push(
        'Mit-USt-Fall darf Vorsteuer 260 und Umsatzsteuer 480 nicht in derselben Buchung kombinieren.',
      )
    }

    if (eventKind === 'purchase') {
      if (!has260) {
        issues.push('Einkauf/Aufwand mit USt braucht Vorsteuer 260.')
      }
      if (has480) {
        issues.push('Einkauf/Aufwand mit USt darf nicht Umsatzsteuer 480 verwenden.')
      }
    } else if (eventKind === 'sale') {
      if (!has480) {
        issues.push('Verkauf mit USt braucht Umsatzsteuer 480.')
      }
      if (has260) {
        issues.push('Verkauf mit USt darf nicht Vorsteuer 260 verwenden.')
      }
    } else {
      issues.push('Umbuchungen erzeugen in diesem Generator keinen Mit-USt-Fall.')
    }

    for (const number of accounts) {
      if (isTaxLineAccount(number) && number !== '260' && number !== '480') {
        issues.push(`Steuerkonto ${number} ist nicht Teil des Schulkontenrahmens für USt/VSt.`)
      }
    }
  }

  const known = new Set(chartOfAccounts.map((account) => account.number))
  for (const number of accounts) {
    if (!known.has(number)) {
      issues.push(`Konto ${number} fehlt im Schulkontenrahmen — Generator darf keine Konten erfinden.`)
    }
  }

  return {
    ok: issues.length === 0,
    issues,
    bookingIssues,
  }
}
