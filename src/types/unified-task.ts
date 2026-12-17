import type { BookingLine } from '../accounting/booking'
import type { LearningDifficulty, LearningTaskKind, LearningTopic } from './learning'

/**
 * Schlüsselstatus einer Aufgabe.
 * Nur `key-ready` darf automatisch bewertet werden.
 * `contradictory` und `no-solution` tragen keine erfundene Musterlösung.
 */
export type TaskValidationStatus = 'key-ready' | 'contradictory' | 'no-solution'

export interface UnifiedLearningTask {
  id: string
  title: string
  topic: LearningTopic | string
  difficulty: LearningDifficulty
  prompt: string
  relevantAccounts: string[]
  /** Leer, wenn kein Schlüssel vorliegt oder die Aufgabe keine Buchungszeilen hat. */
  expectedLines: BookingLine[]
  /** Nur bei schlüsselreifen Aufgaben mit hinterlegter Lösung. */
  solution?: string
  /** Nur wenn die Quelle die Erklärung trägt (Code-Schlüssel oder Kurs-PDF). */
  explanation?: string
  validationStatus: TaskValidationStatus
  /** Herkunft: bestehende lt-*, Kursnotiz oder PDF-Katalog. */
  source: 'lt' | 'course-note' | 'course-pdf'
  kind?: LearningTaskKind
  /** Themenbereich der Übungsbibliothek (11 Bereiche). */
  themeId?: string
}

export interface UnifiedTaskCheckResult {
  autoGradable: boolean
  validationStatus: TaskValidationStatus
  bookingOk: boolean | null
  linesMatch: boolean | null
  fullyCorrect: boolean | null
  issues: string[]
  summary: string
}
