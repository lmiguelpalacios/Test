import type { BookingLine } from '../../accounting/booking'
import type { DiagnosisContext, DiagnosisResult } from '../diagnosis'

/** Progressive hint depth: 1 = nudge, 2 = concrete, 3 = full solution. */
export type HintLevel = 1 | 2 | 3

export interface HintStep {
  level: HintLevel
  title: string
  /** Primary coaching text for this level. */
  body: string
  /** Bullet nudges derived from diagnosis (levels 1–2). */
  bullets: string[]
}

export interface HintSolutionLine {
  accountNumber: string
  side: 'soll' | 'haben'
  amountCents: number
  explanation: string
}

/** Level 3 only — full key with per-line explanations. */
export interface HintSolution {
  lines: HintSolutionLine[]
  summary: string
}

export interface ProgressiveHints {
  /** Diagnosis kinds that drove the coaching copy. */
  focusKinds: string[]
  levels: {
    1: HintStep
    2: HintStep
    3: HintStep & { solution: HintSolution }
  }
}

export interface BuildHintsInput {
  diagnosis: DiagnosisResult
  expected: readonly BookingLine[]
  context: DiagnosisContext
  /** Optional short exercise title for level-3 framing. */
  exerciseTitle?: string
}
