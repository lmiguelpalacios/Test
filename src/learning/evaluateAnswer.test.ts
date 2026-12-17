import { describe, expect, it } from 'vitest'
import { learningTasks } from '../data/learning-tasks'
import { journalLinesToBookingLines } from '../accounting/booking'
import { isTaxLineAccount } from '../accounting/vat'
import { validateJournalEntry } from '../accounting/validateEntry'
import { chartOfAccounts } from '../data/chart-of-accounts'
import { expectedTAccountsAsDraft } from '../abschluss/expectedBalances'
import { balanceSheetSolutionDraft } from '../abschluss/evaluateBalanceSheet'
import { evaluateLearningAnswer, solutionToPracticeDraft } from './evaluateAnswer'
import { expectedLinesFromBooking } from './toUnified'

describe('Lernmodus-Bewertung', () => {
  it('bewertet Musterlösungen aller Buchungsaufgaben als vollständig richtig', () => {
    const bookingTasks = learningTasks.filter((task) => task.kind === 'booking')
    expect(bookingTasks.length).toBe(12)
    for (const task of bookingTasks) {
      const result = evaluateLearningAnswer(task, {
        kind: 'booking',
        answer: task.solution,
      })
      expect(result.fullyCorrect).toBe(true)
      expect(result.score).toBe(task.maxPoints)
      const draft = solutionToPracticeDraft(task)
      const validated = validateJournalEntry(draft, chartOfAccounts)
      expect(validated.ok).toBe(true)
    }
  })

  it('bewertet USt- und Skonto-Aufgaben über Mehrzeilen (Phase-1)', () => {
    const withVat = learningTasks.filter(
      (task) => task.kind === 'booking' && task.solution.vatRate > 0,
    )
    expect(withVat.length).toBeGreaterThan(0)
    for (const task of withVat) {
      if (task.kind !== 'booking') continue
      const expected = expectedLinesFromBooking(task, true)
      expect(expected.length).toBeGreaterThanOrEqual(3)
      const result = evaluateLearningAnswer(task, {
        kind: 'booking_lines',
        lines: expected,
      })
      expect(result.fullyCorrect).toBe(true)

      const draft = solutionToPracticeDraft(task)
      const validated = validateJournalEntry(draft, chartOfAccounts)
      expect(validated.ok).toBe(true)
      if (!validated.ok) continue
      const converted = journalLinesToBookingLines(validated.entry.lines)
      expect(converted.ok).toBe(true)
      if (!converted.ok) continue
      const fromDraft = evaluateLearningAnswer(task, {
        kind: 'booking_lines',
        lines: converted.bookingLines,
      })
      expect(fromDraft.fullyCorrect).toBe(true)
    }
  })

  it('lehnt bei USt eine Antwort ohne Steuerzeile ab', () => {
    const task = learningTasks.find((item) => item.id === 'lt-02')
    if (!task || task.kind !== 'booking') throw new Error('expected booking lt-02')
    const result = evaluateLearningAnswer(task, {
      kind: 'booking_lines',
      lines: [
        { accountNumber: '670', amountCents: 120_000, side: 'soll' },
        { accountNumber: '280', amountCents: 120_000, side: 'haben' },
      ],
    })
    expect(result.fullyCorrect).toBe(false)
  })

  it('lässt das USt-Kriterium weg und akzeptiert die Nettobuchung einer 19-%-Aufgabe', () => {
    const task = learningTasks.find((item) => item.id === 'lt-02')
    if (!task || task.kind !== 'booking') throw new Error('expected booking lt-02')
    expect(task.solution.vatRate).toBe(19)
    const result = evaluateLearningAnswer(
      task,
      {
        kind: 'booking',
        answer: {
          ...task.solution,
          vatRate: 19,
        },
      },
      { vatEnabled: false },
    )
    expect(result.criteria.some((criterion) => criterion.id === 'vat')).toBe(false)
    expect(result.fullyCorrect).toBe(true)
    expect(result.score).toBe(3)
    expect(result.maxPoints).toBe(3)

    const draft = solutionToPracticeDraft(task, { vatEnabled: false })
    expect(draft.vatRate).toBe(0)
    expect(draft.debitAccount).toBe(task.solution.debitAccount)
    expect(draft.creditAccount).toBe(task.solution.creditAccount)
    const validated = validateJournalEntry(draft, chartOfAccounts, { vatEnabled: false })
    expect(validated.ok).toBe(true)
    if (!validated.ok) return
    expect(validated.entry.lines.some((line) => isTaxLineAccount(line.accountNumber))).toBe(
      false,
    )
  })

  it('gibt Teilpunkte und erklärendes Feedback bei Fehlern', () => {
    const task = learningTasks.find((item) => item.id === 'lt-04')!
    if (task.kind !== 'booking') throw new Error('expected booking')
    const result = evaluateLearningAnswer(task, {
      kind: 'booking',
      answer: {
        debitAccount: '608',
        creditAccount: '280',
        netAmountCents: 1_00_000,
        vatRate: 0,
      },
    })
    expect(result.fullyCorrect).toBe(false)
    expect(result.score).toBe(2)
    expect(result.criteria.find((c) => c.id === 'credit')?.ok).toBe(false)
    expect(result.criteria.find((c) => c.id === 'vat')?.feedback).toMatch(
      /Steuersatz|USt/,
    )
  })

  it('erklärt Brutto-als-Netto-Verwechslung bei Zahlungen', () => {
    const task = learningTasks.find((item) => item.id === 'lt-05')!
    if (task.kind !== 'booking') throw new Error('expected booking')
    const result = evaluateLearningAnswer(task, {
      kind: 'booking',
      answer: {
        ...task.solution,
        netAmountCents: 1_00_000,
      },
    })
    expect(result.criteria.find((c) => c.id === 'amount')?.ok).toBe(false)
  })

  it('bewertet Abschluss-T-Konten-Aufgabe gegen Fixture-Journal', () => {
    const task = learningTasks.find((item) => item.id === 'lt-13')!
    if (task.kind !== 't_accounts') throw new Error('expected t_accounts')
    const draft = expectedTAccountsAsDraft(task.fixtureEntries, task.asOf)
    const result = evaluateLearningAnswer(task, {
      kind: 't_accounts',
      draft,
    })
    expect(result.fullyCorrect).toBe(true)
    expect(result.score).toBe(task.maxPoints)
  })

  it('bewertet Abschluss-Bilanz-Aufgabe gegen Fixture-Journal', () => {
    const task = learningTasks.find((item) => item.id === 'lt-14')!
    if (task.kind !== 'bilanz') throw new Error('expected bilanz')
    const draft = balanceSheetSolutionDraft(task.fixtureEntries, task.asOf)
    const result = evaluateLearningAnswer(task, {
      kind: 'bilanz',
      draft,
    })
    expect(result.fullyCorrect).toBe(true)
    expect(result.score).toBe(task.maxPoints)
  })
})
