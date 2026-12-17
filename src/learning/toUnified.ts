import { journalLinesToBookingLines } from '../accounting/booking'
import type { BookingLine } from '../accounting/booking'
import { validateJournalEntry } from '../accounting/validateEntry'
import { chartOfAccounts } from '../data/chart-of-accounts'
import type { BookingLearningTask, LearningTask } from '../types/learning'
import type { UnifiedLearningTask } from '../types/unified-task'

function relevantAccountsFromBooking(task: BookingLearningTask, expected: BookingLine[]): string[] {
  const accounts = new Set<string>([task.solution.debitAccount, task.solution.creditAccount])
  for (const line of expected) accounts.add(line.accountNumber)
  return [...accounts]
}

export function expectedLinesFromBooking(
  task: BookingLearningTask,
  vatEnabled = true,
): BookingLine[] {
  const result = validateJournalEntry(
    {
      date: '2026-10-12',
      documentNumber: `LERN-${String(task.number).padStart(3, '0')}`,
      description: `[Lernmodus] ${task.title}`,
      debitAccount: task.solution.debitAccount,
      creditAccount: task.solution.creditAccount,
      netAmountCents: task.solution.netAmountCents,
      vatRate: vatEnabled ? task.solution.vatRate : 0,
    },
    chartOfAccounts,
    { vatEnabled },
  )
  if (!result.ok) return []
  const converted = journalLinesToBookingLines(result.entry.lines)
  return converted.ok ? converted.bookingLines : []
}

export function toUnifiedLearningTask(
  task: LearningTask,
  options?: { vatEnabled?: boolean },
): UnifiedLearningTask {
  const vatEnabled = options?.vatEnabled !== false
  if (task.kind === 'booking') {
    const expectedLines = expectedLinesFromBooking(task, vatEnabled)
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
