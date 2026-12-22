import type { BookingLine } from '../../accounting/booking'
import type { TaskValidationStatus } from '../../types/unified-task'
import type { ExpectedChoice, ExpectedNumeric } from './types'

const MAX_NUMERIC_DECIMALS = 4

/** Gültige Buchungszeilen: ≥2 Zeilen, positive Beträge, Soll = Haben. */
export function hasValidExpectedLines(lines: readonly BookingLine[] | undefined): boolean {
  if (!lines || lines.length < 2) return false
  let soll = 0
  let haben = 0
  for (const line of lines) {
    if (
      !line.accountNumber?.trim() ||
      (line.side !== 'soll' && line.side !== 'haben') ||
      !Number.isFinite(line.amountCents) ||
      line.amountCents <= 0
    ) {
      return false
    }
    if (line.side === 'soll') soll += line.amountCents
    else haben += line.amountCents
  }
  return soll === haben && soll > 0
}

/** Gültige Rechenaufgabe: endliche Zahl, Einheit, optionale Toleranz, decimals 0–4. */
export function hasValidExpectedNumeric(
  expected: ExpectedNumeric | undefined | null,
): expected is ExpectedNumeric {
  if (!expected) return false
  return (
    Number.isFinite(expected.value) &&
    typeof expected.unit === 'string' &&
    expected.unit.trim().length > 0 &&
    (expected.tolerance === undefined ||
      (Number.isFinite(expected.tolerance) && expected.tolerance >= 0)) &&
    (expected.decimals === undefined ||
      (Number.isInteger(expected.decimals) &&
        expected.decimals >= 0 &&
        expected.decimals <= MAX_NUMERIC_DECIMALS))
  )
}

/** Gültige Multiple-Choice: ≥2 Optionen, korrekte ID kommt vor. */
export function hasValidExpectedChoice(
  expected: ExpectedChoice | undefined | null,
): expected is ExpectedChoice {
  if (!expected) return false
  if (!Array.isArray(expected.options) || expected.options.length < 2) return false
  const ids = new Set<string>()
  for (const option of expected.options) {
    if (!option.id?.trim() || !option.label?.trim()) return false
    if (ids.has(option.id)) return false
    ids.add(option.id)
  }
  return ids.has(expected.correctOptionId)
}

export interface KeyReadySolutionInput {
  validationStatus: TaskValidationStatus
  expectedLines?: readonly BookingLine[]
  expectedNumeric?: ExpectedNumeric | null
  expectedChoice?: ExpectedChoice | null
}

/**
 * Schlüsselreif nur bei validationStatus === 'key-ready' und
 * gültigen expectedLines ODER expectedNumeric ODER expectedChoice.
 */
export function isKeyReadySolution(task: KeyReadySolutionInput): boolean {
  if (task.validationStatus !== 'key-ready') return false
  return (
    hasValidExpectedLines(task.expectedLines) ||
    hasValidExpectedNumeric(task.expectedNumeric) ||
    hasValidExpectedChoice(task.expectedChoice)
  )
}

export function keyReadySolutionKind(
  task: KeyReadySolutionInput,
): 'booking' | 'numeric' | 'choice' | null {
  if (task.validationStatus !== 'key-ready') return null
  if (hasValidExpectedLines(task.expectedLines)) return 'booking'
  if (hasValidExpectedNumeric(task.expectedNumeric)) return 'numeric'
  if (hasValidExpectedChoice(task.expectedChoice)) return 'choice'
  return null
}
