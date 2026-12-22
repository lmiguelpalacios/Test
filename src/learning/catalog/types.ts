import type { BookingLine } from '../../accounting/booking'
import type { LearningDifficulty } from '../../types/learning'
import type { TaskValidationStatus } from '../../types/unified-task'

/** Aufgabentypen der Übungsbibliothek (Kurs + Demo). */
export type ExerciseType =
  | 'booking'
  | 'fill_accounts'
  | 'soll_haben'
  | 'bilanz_aenderung'
  | 'brutto_netto'
  | 'amounts'
  | 'numeric'
  | 'choice'
  | 't_accounts'
  | 'close_accounts'
  | 'guv'
  | 'bilanz'
  | 'complex'
  | 'fall'

/** USt-Filter und Pädagogik: ohne → mit → gemischt. */
export type VatMode = 'ohne' | 'mit'

export type AmountKind = 'netto' | 'brutto' | 'ohne USt'

/** Rechenaufgabe: Zahlenfeld mit Einheit und Toleranz. */
export interface ExpectedNumeric {
  value: number
  /** Anzeige z. B. €, %, Jahre, Stück */
  unit: string
  /** Absolute Toleranz; Standard 0,01 bei €, sonst 0,1 */
  tolerance?: number
  /** Nachkommastellen für Rundungsvergleich; Standard 2 bei €, sonst 1 */
  decimals?: number
}

/** Multiple-Choice mit eindeutiger korrekter Option. */
export interface ExpectedChoice {
  options: { id: string; label: string }[]
  correctOptionId: string
}

export interface CatalogExercise {
  id: string
  themeId: string
  title: string
  difficulty: LearningDifficulty
  exerciseType: ExerciseType
  vatMode: VatMode
  amountKind: AmountKind
  validationStatus: TaskValidationStatus
  prompt: string
  explanation?: string
  sourceRef: string
  relevantAccounts: string[]
  /** Buchungsschlüssel; leer bei reinen Rechen-/Choice-Aufgaben. */
  expectedLines: BookingLine[]
  /** Rechenaufgabe — alternativ oder ergänzend zum Buchungsschlüssel. */
  expectedNumeric?: ExpectedNumeric
  /** Multiple-Choice — alternativ zum Buchungsschlüssel. */
  expectedChoice?: ExpectedChoice
}

export const EXERCISE_TYPE_LABELS: Record<ExerciseType, string> = {
  booking: 'Buchung',
  fill_accounts: 'Konten zuordnen',
  soll_haben: 'Soll / Haben',
  bilanz_aenderung: 'Bilanzänderung',
  brutto_netto: 'Brutto / Netto',
  amounts: 'Beträge',
  numeric: 'Rechenaufgabe',
  choice: 'Multiple-Choice',
  t_accounts: 'T-Konten',
  close_accounts: 'Konten abschließen',
  guv: 'GuV',
  bilanz: 'Bilanz',
  complex: 'Komplex',
  fall: 'Abschlussfall',
}

export const VAT_MODE_LABELS: Record<VatMode | 'alle', string> = {
  alle: 'Alle',
  ohne: 'Ohne Umsatzsteuer',
  mit: 'Mit Umsatzsteuer',
}

/** Anzeige: leicht → Einfach (Vorgabe einfach | mittel | schwer). */
export const EXERCISE_DIFFICULTY_LABELS: Record<LearningDifficulty, string> = {
  leicht: 'Einfach',
  mittel: 'Mittel',
  schwer: 'Schwer',
}

export function defaultNumericTolerance(expected: ExpectedNumeric): number {
  if (expected.tolerance !== undefined) return expected.tolerance
  return expected.unit.trim() === '€' ? 0.01 : 0.1
}

export function defaultNumericDecimals(expected: ExpectedNumeric): number {
  if (expected.decimals !== undefined) return expected.decimals
  return expected.unit.trim() === '€' ? 2 : 1
}
