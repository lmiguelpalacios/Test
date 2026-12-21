import { describe, expect, it } from 'vitest'
import { learningTasks } from '../data/learning-tasks'
import { evaluateLearningAnswer } from '../learning/evaluateAnswer'
import { checkUnifiedBookingTask, getUnifiedLearningTask } from '../learning/unifiedTasks'
import { expectedLinesFromBooking } from '../learning/toUnified'
import {
  isCompletelyEmptyBookingLine,
  omitCompletelyEmptyBookingLines,
} from './emptyBookingLines'

describe('Leere Buchungszeilen vor der Bewertung', () => {
  it('erkennt komplett leere Zeilen und behält teilweise gefüllte', () => {
    expect(
      isCompletelyEmptyBookingLine({
        accountNumber: '',
        debitCents: 0,
        creditCents: 0,
      }),
    ).toBe(true)
    expect(
      isCompletelyEmptyBookingLine({
        accountNumber: '280',
        debitCents: 0,
        creditCents: 0,
      }),
    ).toBe(false)
    expect(
      isCompletelyEmptyBookingLine({
        accountNumber: '',
        amountCents: 100,
        side: 'soll',
      }),
    ).toBe(false)

    const compact = omitCompletelyEmptyBookingLines([
      { accountNumber: '801', amountCents: 100, side: 'soll' },
      { accountNumber: '280', amountCents: 100, side: 'haben' },
      { accountNumber: '', debitCents: 0, creditCents: 0 },
    ])
    expect(compact).toHaveLength(2)
  })

  it('bewertet eine korrekte 2-Zeilen-Antwort trotz leerer dritter Zeile als richtig', () => {
    const task = learningTasks.find((item) => item.id === 'lt-01')
    if (!task || task.kind !== 'booking') throw new Error('lt-01 booking expected')
    const expected = expectedLinesFromBooking(task, true)
    expect(expected.length).toBeGreaterThanOrEqual(2)

    const withEmptyTrailer = [
      ...expected.map((line) => ({
        accountNumber: line.accountNumber,
        debitCents: line.side === 'soll' ? line.amountCents : 0,
        creditCents: line.side === 'haben' ? line.amountCents : 0,
      })),
      { accountNumber: '', debitCents: 0, creditCents: 0 },
    ]

    const result = evaluateLearningAnswer(task, {
      kind: 'booking_lines',
      lines: withEmptyTrailer,
    })
    expect(result.fullyCorrect).toBe(true)
  })

  it('lehnt teilweise gefüllte falsche Zeilen weiterhin ab', () => {
    const task = learningTasks.find((item) => item.id === 'lt-01')
    if (!task || task.kind !== 'booking') throw new Error('lt-01 booking expected')
    const result = evaluateLearningAnswer(task, {
      kind: 'booking_lines',
      lines: [
        { accountNumber: '280', debitCents: 0, creditCents: 0 },
        { accountNumber: '', debitCents: 0, creditCents: 0 },
      ],
    })
    expect(result.fullyCorrect).toBe(false)
  })

  it('erwähnt USt/Skonto in der Zusammenfassung nur bei passenden Aufgaben', () => {
    const ohne = learningTasks.find(
      (item) => item.kind === 'booking' && item.solution.vatRate === 0,
    )
    const mit = learningTasks.find(
      (item) => item.kind === 'booking' && item.solution.vatRate > 0,
    )
    if (!ohne || ohne.kind !== 'booking') throw new Error('ohne-USt Aufgabe fehlt')
    if (!mit || mit.kind !== 'booking') throw new Error('mit-USt Aufgabe fehlt')

    const wrongOhne = evaluateLearningAnswer(ohne, {
      kind: 'booking_lines',
      lines: [
        { accountNumber: '280', amountCents: 1, side: 'soll' },
        { accountNumber: '300', amountCents: 1, side: 'haben' },
      ],
    })
    expect(wrongOhne.fullyCorrect).toBe(false)
    expect(wrongOhne.summary).not.toMatch(/USt|Skonto/i)

    const wrongMit = evaluateLearningAnswer(mit, {
      kind: 'booking_lines',
      lines: [
        { accountNumber: '280', amountCents: 1, side: 'soll' },
        { accountNumber: '300', amountCents: 1, side: 'haben' },
      ],
    })
    expect(wrongMit.fullyCorrect).toBe(false)
    expect(wrongMit.summary).toMatch(/USt|Skonto/i)
  })

  it('ignoriert leere Trailer-Zeilen auch im Katalog-Checker', () => {
    const task = getUnifiedLearningTask('lt-01')
    expect(task).toBeTruthy()
    if (!task || !task.expectedLines.length) return
    const lines = [
      ...task.expectedLines.map((line) => ({
        accountNumber: line.accountNumber,
        amountCents: line.amountCents,
        side: line.side,
      })),
      { accountNumber: '', debitCents: 0, creditCents: 0 },
    ]
    const result = checkUnifiedBookingTask(task, lines)
    expect(result.fullyCorrect).toBe(true)
  })
})
