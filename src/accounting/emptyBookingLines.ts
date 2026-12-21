import type { BookingLineInput } from './booking'

function lineAccount(line: BookingLineInput): string {
  return String(line.accountNumber ?? '').trim()
}

function lineAmountCents(line: BookingLineInput): number {
  if ('amountCents' in line && typeof line.amountCents === 'number') {
    return Math.abs(line.amountCents)
  }
  const debit = 'debitCents' in line && typeof line.debitCents === 'number' ? line.debitCents : 0
  const credit =
    'creditCents' in line && typeof line.creditCents === 'number' ? line.creditCents : 0
  return Math.abs(debit) + Math.abs(credit)
}

/** Completely blank trailing/extra row: no account and no amount. */
export function isCompletelyEmptyBookingLine(line: BookingLineInput): boolean {
  return !lineAccount(line) && lineAmountCents(line) === 0
}

/**
 * Drops blank rows before grading so a correct 2-line answer is not failed by
 * a third unused empty row. Partially filled rows stay and still fail validation.
 */
export function omitCompletelyEmptyBookingLines(
  lines: readonly BookingLineInput[],
): BookingLineInput[] {
  return lines.filter((line) => !isCompletelyEmptyBookingLine(line))
}
