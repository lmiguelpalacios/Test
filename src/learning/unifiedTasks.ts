import { sameBookingLineSet, validateBookingLines } from '../accounting/booking'
import type { BookingLineInput } from '../accounting/booking'
import { omitCompletelyEmptyBookingLines } from '../accounting/emptyBookingLines'
import { chartOfAccounts } from '../data/chart-of-accounts'
import { learningTasks } from '../data/learning-tasks'
import type { Account } from '../types/accounting'
import type {
  UnifiedLearningTask,
  UnifiedTaskCheckResult,
} from '../types/unified-task'
import {
  buildPracticeCatalog,
  CATALOG_EXERCISES,
  getPracticeTask,
  hasValidExpectedLines,
  isKeyReadySolution,
  keyReadySolutionKind,
  type PracticeTask,
} from './catalog'
import { toUnifiedLearningTask } from './toUnified'

export { toUnifiedLearningTask } from './toUnified'

/**
 * Frühere Kursnotizen ohne Schlüssel — im Katalog als ex-* weitergeführt.
 * Export bleibt für Tests, die die alten IDs noch referenzieren.
 */
export const COURSE_UNSOLVED_TASKS: UnifiedLearningTask[] = CATALOG_EXERCISES.filter(
  (task) =>
    task.validationStatus !== 'key-ready' ||
    task.id.startsWith('ex-wb-') ||
    task.id.startsWith('ex-d-') ||
    task.id === 'ex-f-01' ||
    task.id === 'ex-k-08',
)
  .filter((task) =>
    [
      'ex-wb-01',
      'ex-wb-02',
      'ex-b-04',
      'ex-w-14',
      'ex-w-15',
      'ex-k-15',
      'ex-d-03',
      'ex-d-01',
      'ex-f-01',
      'ex-k-08',
    ].includes(task.id),
  )
  .map((task) => ({
    id: legacyCourseId(task.id),
    title: task.title,
    topic: task.themeId,
    difficulty: task.difficulty,
    prompt: task.prompt,
    relevantAccounts: task.relevantAccounts,
    expectedLines: [],
    explanation: task.explanation,
    validationStatus: task.validationStatus,
    source: 'course-note' as const,
    themeId: task.themeId,
  }))

function legacyCourseId(id: string): string {
  const map: Record<string, string> = {
    'ex-wb-01': 'kurs-ewb-muster',
    'ex-wb-02': 'kurs-pwb-muster',
    'ex-b-04': 'kurs-unfertige-bv',
    'ex-w-14': 'kurs-verkaufsskonto-fibu6',
    'ex-w-15': 'kurs-heizoel-6500',
    'ex-k-15': 'kurs-loehne-6300',
    'ex-d-03': 'kurs-gwg',
    'ex-d-01': 'kurs-degressiv',
    'ex-f-01': 'kurs-fremdwährung',
    'ex-k-08': 'kurs-musterklausur',
  }
  return map[id] ?? id
}

export const unifiedLearningCatalog: UnifiedLearningTask[] = buildPracticeCatalog(true)

export function getUnifiedLearningTask(id: string): UnifiedLearningTask | undefined {
  return (
    getPracticeTask(id, true) ??
    COURSE_UNSOLVED_TASKS.find((task) => task.id === id) ??
    learningTasks.map((task) => toUnifiedLearningTask(task)).find((task) => task.id === id)
  )
}

export function isAutoGradable(task: UnifiedLearningTask): boolean {
  return isKeyReadySolution(task)
}

/**
 * Prüft eine Zeilenantwort. Nur key-ready mit erwarteten Buchungszeilen
 * wird gegen den Schlüssel gehalten. contradictory / no-solution nie.
 */
export function checkUnifiedBookingTask(
  task: UnifiedLearningTask,
  lines: readonly BookingLineInput[],
  accounts: Account[] = chartOfAccounts,
): UnifiedTaskCheckResult {
  if (task.validationStatus !== 'key-ready') {
    return {
      autoGradable: false,
      validationStatus: task.validationStatus,
      bookingOk: null,
      linesMatch: null,
      fullyCorrect: null,
      issues: [],
      summary:
        task.validationStatus === 'contradictory'
          ? 'Quellen widersprechen sich. Die Aufgabe wird nicht automatisch bewertet.'
          : 'Kein Schlüssel in den Unterlagen. Die Aufgabe wird nicht automatisch bewertet.',
    }
  }

  if (task.kind && task.kind !== 'booking') {
    return {
      autoGradable: true,
      validationStatus: 'key-ready',
      bookingOk: null,
      linesMatch: null,
      fullyCorrect: null,
      issues: [],
      summary:
        'Schlüsselreif über den bestehenden Abschluss-Evaluator, nicht über eine Buchungszeilenliste.',
    }
  }

  const solutionKind = keyReadySolutionKind(task)
  if (solutionKind === 'numeric' || solutionKind === 'choice') {
    return {
      autoGradable: true,
      validationStatus: 'key-ready',
      bookingOk: null,
      linesMatch: null,
      fullyCorrect: null,
      issues: [],
      summary:
        solutionKind === 'numeric'
          ? 'Schlüsselreif als Rechenaufgabe — Bewertung über Zahlenfeld.'
          : 'Schlüsselreif als Multiple-Choice — Bewertung über Auswahl.',
    }
  }

  if (!hasValidExpectedLines(task.expectedLines)) {
    return {
      autoGradable: false,
      validationStatus: task.validationStatus,
      bookingOk: null,
      linesMatch: null,
      fullyCorrect: null,
      issues: [],
      summary: 'Kein Buchungszeilen-Schlüssel für die automatische Bewertung.',
    }
  }

  const compactLines = omitCompletelyEmptyBookingLines(lines)
  const booking = validateBookingLines(compactLines, accounts)
  if (!booking.ok) {
    return {
      autoGradable: true,
      validationStatus: 'key-ready',
      bookingOk: false,
      linesMatch: false,
      fullyCorrect: false,
      issues: booking.issues.map((issue) => issue.message),
      summary: 'Die Buchungszeilen sind ungültig.',
    }
  }

  const linesMatch = sameBookingLineSet(booking.bookingLines, task.expectedLines)
  return {
    autoGradable: true,
    validationStatus: 'key-ready',
    bookingOk: true,
    linesMatch,
    fullyCorrect: linesMatch,
    issues: linesMatch ? [] : ['Die Zeilen entsprechen nicht dem Schlüssel (Konto, Betrag, Soll/Haben).'],
    summary: linesMatch
      ? 'Die Zeilen entsprechen dem Schlüssel.'
      : 'Die Zeilen weichen vom Schlüssel ab.',
  }
}

export function practiceTaskToUnified(task: PracticeTask): UnifiedLearningTask {
  return task
}
