import { journalLinesToBookingLines, sameBookingLineSet, validateBookingLines } from '../accounting/booking'
import type { BookingLine, BookingLineInput } from '../accounting/booking'
import { chartOfAccounts } from '../data/chart-of-accounts'
import { learningTasks } from '../data/learning-tasks'
import { validateJournalEntry } from '../accounting/validateEntry'
import type { Account } from '../types/accounting'
import type { BookingLearningTask, LearningTask } from '../types/learning'
import type {
  UnifiedLearningTask,
  UnifiedTaskCheckResult,
} from '../types/unified-task'

/**
 * Kurskatalog-Einträge ohne Schlüssel. Keine Musterlösung wird ergänzt.
 * Die Texte folgen docs/fibu-quellen/fachliche-referenz.md.
 */
export const COURSE_UNSOLVED_TASKS: UnifiedLearningTask[] = [
  {
    id: 'kurs-ewb-muster',
    title: 'Einzelwertberichtigung (Musterbuchung der Vorlesung)',
    topic: 'wertberichtigung',
    difficulty: 'schwer',
    prompt:
      'Die Vorlesung bucht die EWB-Einstellung 6952 an 2410 und im ersten Schritt 2400 an 2400. Der Plan führt 367 als Einzelwertberichtigung. Kein Schlüssel.',
    relevantAccounts: ['240', '241', '367', '6952'],
    expectedLines: [],
    validationStatus: 'contradictory',
    source: 'course-note',
  },
  {
    id: 'kurs-pwb-muster',
    title: 'Pauschalwertberichtigung (Musterbuchung der Vorlesung)',
    topic: 'wertberichtigung',
    difficulty: 'schwer',
    prompt:
      'Die Vorlesung bucht 6953 an 2400. Der Plan führt 368 als Pauschalwertberichtigung. Kein Schlüssel.',
    relevantAccounts: ['240', '368', '6953'],
    expectedLines: [],
    validationStatus: 'contradictory',
    source: 'course-note',
  },
  {
    id: 'kurs-unfertige-bv',
    title: 'Bestandsveränderung unfertige Erzeugnisse (Teil-3-Lösung)',
    topic: 'bestandsveraenderung',
    difficulty: 'mittel',
    prompt:
      'Die Teil-3-Lösung vertauscht 2100 und 5210 bei unfertigen Erzeugnissen und widerspricht der Vorlesung. Kein Schlüssel aus dieser Lösung.',
    relevantAccounts: ['21', '521'],
    expectedLines: [],
    validationStatus: 'contradictory',
    source: 'course-note',
  },
  {
    id: 'kurs-verkaufsskonto-fibu6',
    title: 'Verkaufsskonto Fibu-6-Lösung',
    topic: 'warenverkauf',
    difficulty: 'mittel',
    prompt:
      'Die Fibu-6-Lösung mindert beim Kundenskonto 2600. Vorlesung und Teil-3-Lösung B9 mindern 4800. Kein Schlüssel.',
    relevantAccounts: ['240', '260', '280', '480', '5002'],
    expectedLines: [],
    validationStatus: 'contradictory',
    source: 'course-note',
  },
  {
    id: 'kurs-heizoel-6500',
    title: 'Heizöl auf 6500 (Fibu-6-Lösung)',
    topic: 'geschaeftsvorfall',
    difficulty: 'mittel',
    prompt:
      'Die Lösung bucht Heizöl auf 6500. Im Plan ist 650 Abschreibungen auf Sachanlagen und 605 Energie. Kein Schlüssel.',
    relevantAccounts: ['605', '650'],
    expectedLines: [],
    validationStatus: 'contradictory',
    source: 'course-note',
  },
  {
    id: 'kurs-loehne-6300',
    title: 'Fertigungslöhne auf 6300 (Fibu-6-Lösung)',
    topic: 'geschaeftsvorfall',
    difficulty: 'mittel',
    prompt:
      'Die Lösung bucht Löhne auf 6300. Im Plan ist 62 Löhne und 63 Gehälter. Kein Schlüssel.',
    relevantAccounts: ['62', '63'],
    expectedLines: [],
    validationStatus: 'contradictory',
    source: 'course-note',
  },
  {
    id: 'kurs-gwg',
    title: 'Geringwertige Wirtschaftsgüter',
    topic: 'gwg',
    difficulty: 'mittel',
    prompt:
      'Die Folie nennt die GWG-Grenzen und den Sammelposten. Betrag, Kontonummer und Buchungssatz fehlen. 089 und 654 stehen im Plan, die Folie zitiert sie nicht.',
    relevantAccounts: ['089', '654'],
    expectedLines: [],
    validationStatus: 'no-solution',
    source: 'course-note',
  },
  {
    id: 'kurs-degressiv',
    title: 'Degressive Abschreibung und Wechsel',
    topic: 'abschreibung',
    difficulty: 'schwer',
    prompt:
      'Regel ohne durchgerechnete Tabelle. Das Arbeitsblatt nennt keinen Prozentsatz. Kein Buchungssatz in den Unterlagen.',
    relevantAccounts: ['071', '084', '650'],
    expectedLines: [],
    validationStatus: 'no-solution',
    source: 'course-note',
  },
  {
    id: 'kurs-fremdwährung',
    title: 'Fremdwährungsverbindlichkeit (Musterklausur)',
    topic: 'fremdwährung',
    difficulty: 'schwer',
    prompt:
      'Die Klausur gibt Kurse vor. Ein Differenzkonto und eine Lösung fehlen. Der Plan hat kein Devisenkonto.',
    relevantAccounts: ['44', '608'],
    expectedLines: [],
    validationStatus: 'no-solution',
    source: 'course-note',
  },
  {
    id: 'kurs-musterklausur',
    title: 'Musterklausur Finanzbuchhaltung',
    topic: 'klausur',
    difficulty: 'schwer',
    prompt:
      'Drei Seiten, Bilanzstichtag 31.12.2026, keine Lösung in den 13 PDFs. Mehrere Punkte nennen kein Konto.',
    relevantAccounts: ['260', '480'],
    expectedLines: [],
    validationStatus: 'no-solution',
    source: 'course-note',
  },
]

function relevantAccountsFromBooking(task: BookingLearningTask, expected: BookingLine[]): string[] {
  const accounts = new Set<string>([task.solution.debitAccount, task.solution.creditAccount])
  for (const line of expected) accounts.add(line.accountNumber)
  return [...accounts]
}

function expectedLinesFromBooking(task: BookingLearningTask): BookingLine[] {
  const result = validateJournalEntry(
    {
      date: '2026-10-12',
      documentNumber: `LERN-${String(task.number).padStart(3, '0')}`,
      description: `[Lernmodus] ${task.title}`,
      debitAccount: task.solution.debitAccount,
      creditAccount: task.solution.creditAccount,
      netAmountCents: task.solution.netAmountCents,
      vatRate: task.solution.vatRate,
    },
    chartOfAccounts,
  )
  if (!result.ok) return []
  const converted = journalLinesToBookingLines(result.entry.lines)
  return converted.ok ? converted.bookingLines : []
}

export function toUnifiedLearningTask(task: LearningTask): UnifiedLearningTask {
  if (task.kind === 'booking') {
    const expectedLines = expectedLinesFromBooking(task)
    return {
      id: task.id,
      title: task.title,
      topic: task.topic,
      difficulty: task.difficulty,
      prompt: task.scenario,
      relevantAccounts: relevantAccountsFromBooking(task, expectedLines),
      expectedLines,
      solution: `${task.solution.debitAccount} an ${task.solution.creditAccount}`,
      explanation: task.explanation,
      validationStatus: expectedLines.length > 0 ? 'key-ready' : 'no-solution',
      source: 'lt',
      kind: 'booking',
    }
  }

  return {
    id: task.id,
    title: task.title,
    topic: task.topic,
    difficulty: task.difficulty,
    prompt: task.scenario,
    relevantAccounts: [],
    expectedLines: [],
    explanation: task.explanation,
    validationStatus: 'key-ready',
    source: 'lt',
    kind: task.kind,
  }
}

export const unifiedLearningCatalog: UnifiedLearningTask[] = [
  ...learningTasks.map(toUnifiedLearningTask),
  ...COURSE_UNSOLVED_TASKS,
]

export function getUnifiedLearningTask(id: string): UnifiedLearningTask | undefined {
  return unifiedLearningCatalog.find((task) => task.id === id)
}

export function isAutoGradable(task: UnifiedLearningTask): boolean {
  return task.validationStatus === 'key-ready'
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
  if (!isAutoGradable(task)) {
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

  const booking = validateBookingLines(lines, accounts)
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
