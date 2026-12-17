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
  | 't_accounts'
  | 'close_accounts'
  | 'guv'
  | 'bilanz'
  | 'complex'
  | 'fall'

/** USt-Filter und Pädagogik: ohne → mit → gemischt. */
export type VatMode = 'ohne' | 'mit'

export type AmountKind = 'netto' | 'brutto' | 'ohne USt'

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
  /** Nur bei key-ready Buchungsaufgaben mit eindeutigem Satz. */
  expectedLines: BookingLine[]
}

export const EXERCISE_TYPE_LABELS: Record<ExerciseType, string> = {
  booking: 'Buchung',
  fill_accounts: 'Konten zuordnen',
  soll_haben: 'Soll / Haben',
  bilanz_aenderung: 'Bilanzänderung',
  brutto_netto: 'Brutto / Netto',
  amounts: 'Beträge',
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
