import {
  validateBookingLines,
  type BookingLine,
  type BookingIssue,
} from '../../accounting/booking'
import { chartOfAccounts } from '../../data/chart-of-accounts'
import { isTaxLineAccount } from '../../accounting/vat'
import type { GeneratorVatCase } from './types'

export interface GeneratedValidation {
  ok: boolean
  issues: string[]
  bookingIssues: BookingIssue[]
}

/**
 * Validate a generated exercise before showing it.
 * - Phase-1 booking rules (accounts in Schulkontenrahmen, balance, ≥2 lines)
 * - Explicit USt: ohne never touches 260/480; mit must include the matching tax line
 */
export function validateGeneratedExercise(
  lines: readonly BookingLine[],
  vatCase: GeneratorVatCase,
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
  const hasTax = accounts.some(isTaxLineAccount)

  if (vatCase === 'ohne' && hasTax) {
    issues.push('Ohne-USt-Fall darf keine Konten 260/480 enthalten.')
  }

  if (vatCase === 'mit') {
    const has260 = accounts.includes('260')
    const has480 = accounts.includes('480')
    if (!has260 && !has480) {
      issues.push('Mit-USt-Fall braucht Vorsteuer 260 oder Umsatzsteuer 480.')
    }
    // Expense cases use 260; sales use 480 — never invent other tax accounts.
    for (const number of accounts) {
      if (isTaxLineAccount(number) && number !== '260' && number !== '480') {
        issues.push(`Steuerkonto ${number} ist nicht Teil des Schulkontenrahmens für USt/VSt.`)
      }
    }
  }

  // Every account must exist in the printed plan (also covered by validateBookingLines).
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
