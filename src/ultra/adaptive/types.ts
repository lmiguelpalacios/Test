import type { DiagnosisKind, DiagnosisResult } from '../diagnosis'
import type { GeneratorTemplateId, GeneratorVatCase } from '../generator'

/**
 * Fachliche Lernschwerpunkte — mapped from diagnosis kinds + template families.
 * No invented accounts; skills only point at existing generator templates.
 */
export type AdaptiveSkill =
  | 'sides'
  | 'balance_sheet'
  | 'expense'
  | 'revenue'
  | 'vat_input'
  | 'vat_output'
  | 'amounts'
  | 'structure'

/** One checked attempt in the Ultra generator session. */
export interface AdaptiveAttempt {
  templateId: GeneratorTemplateId
  vatCase: GeneratorVatCase
  correct: boolean
  /** Error kinds from diagnosis; empty when correct. */
  diagnosisKinds: DiagnosisKind[]
  /** Skills inferred from this attempt (weaknesses when wrong). */
  skills: AdaptiveSkill[]
}

/** Session-local progress for adaptive recommendations. */
export interface AdaptiveSession {
  attempts: AdaptiveAttempt[]
}

export interface AdaptiveRecommendation {
  templateId: GeneratorTemplateId
  /** Prefer this USt case when generating the next exercise. */
  preferredVatCase: GeneratorVatCase
  /** Short German title for the UI (from template family, not a fake key). */
  label: string
  /** Explainable reason — fachlich, no invented accounts. */
  reason: string
  /** Skills this recommendation trains. */
  focusSkills: AdaptiveSkill[]
  /** Higher = stronger match to current weaknesses / progress. */
  priority: number
}

export interface RecommendInput {
  session: AdaptiveSession
  /** Latest diagnosis after a failed check; omit when last attempt was correct. */
  lastDiagnosis?: DiagnosisResult | null
  /** Template of the exercise just checked (if any). */
  lastTemplateId?: GeneratorTemplateId
  lastVatCase?: GeneratorVatCase
  /** How many suggestions to return (default 3). */
  limit?: number
}

export interface RecommendResult {
  recommendations: AdaptiveRecommendation[]
  /** Session snapshot for the panel. */
  summary: {
    attempts: number
    correct: number
    wrong: number
    topWeaknesses: AdaptiveSkill[]
  }
}
