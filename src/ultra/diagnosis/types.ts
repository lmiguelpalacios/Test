import type { BookingLine } from '../../accounting/booking'

/**
 * Structured Ultra diagnosis kinds.
 * Only emit a kind when the match is clear — prefer `unclear` over a guess.
 */
export type DiagnosisKind =
  | 'match'
  | 'side_swap'
  | 'wrong_account'
  | 'wrong_amount'
  | 'missing_line'
  | 'extra_line'
  | 'missing_vat'
  | 'wrong_vat_rate'
  | 'net_gross_mixup'
  | 'unclear'

export type DiagnosisConfidence = 'high'

export interface DiagnosisContext {
  /** Net base used to build the exercise (before tax when mit). */
  netCents: number
  /** Expected USt rate for the case (0 = ohne). */
  vatRate: 0 | 7 | 19
  amountKind?: 'netto' | 'brutto' | 'aufgabenbetrag' | 'ohne USt'
  /** Accounts from the expected key / template — never invent others as “correct”. */
  relevantAccounts?: readonly string[]
}

export interface DiagnosisFinding {
  kind: DiagnosisKind
  confidence: DiagnosisConfidence
  message: string
  /** Index in the student’s validated booking lines. */
  actualIndex?: number
  /** Index in the expected key. */
  expectedIndex?: number
  accountNumber?: string
  /** Partial credit for this finding (0 … maxPoints). */
  points: number
  maxPoints: number
}

export interface DiagnosisResult {
  fullyCorrect: boolean
  score: number
  maxPoints: number
  findings: DiagnosisFinding[]
  summary: string
}

export interface DiagnoseInput {
  actual: readonly BookingLine[]
  expected: readonly BookingLine[]
  context: DiagnosisContext
}
