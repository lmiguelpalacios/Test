import { describe, expect, it } from 'vitest'
import { chartOfAccounts } from '../data/chart-of-accounts'
import { learningTasks } from '../data/learning-tasks'
import {
  COURSE_UNSOLVED_TASKS,
  checkUnifiedBookingTask,
  getUnifiedLearningTask,
  isAutoGradable,
  unifiedLearningCatalog,
} from './unifiedTasks'

describe('Einheitliches Aufgabenmodell', () => {
  it('übernimmt alle lt-* ohne die bestehende Liste zu ändern', () => {
    expect(learningTasks.map((task) => task.id)).toEqual([
      'lt-01',
      'lt-02',
      'lt-03',
      'lt-04',
      'lt-05',
      'lt-06',
      'lt-07',
      'lt-08',
      'lt-09',
      'lt-10',
      'lt-11',
      'lt-12',
      'lt-13',
      'lt-14',
      'lt-15',
    ])
    for (const task of learningTasks) {
      const unified = getUnifiedLearningTask(task.id)
      expect(unified).toBeDefined()
      expect(unified?.title).toBe(task.title)
      expect(unified?.prompt).toBe(task.scenario)
      expect(unified?.difficulty).toBe(task.difficulty)
      expect(unified?.validationStatus).toBe('key-ready')
      expect(unified?.explanation).toBe(task.explanation)
    }
  })

  it('legt Buchungsaufgaben mit erwarteten Zeilen und relevanten Konten an', () => {
    const task = getUnifiedLearningTask('lt-02')
    expect(task?.kind).toBe('booking')
    expect(task?.expectedLines.length).toBeGreaterThanOrEqual(3)
    expect(task?.relevantAccounts).toEqual(expect.arrayContaining(['670', '280', '260']))
    expect(task?.solution).toContain('670')
  })

  it('bewertet nur key-ready Buchungsaufgaben automatisch', () => {
    const ready = getUnifiedLearningTask('lt-01')!
    expect(isAutoGradable(ready)).toBe(true)
    const ok = checkUnifiedBookingTask(ready, ready.expectedLines, chartOfAccounts)
    expect(ok.fullyCorrect).toBe(true)

    const swapped = checkUnifiedBookingTask(
      ready,
      [
        { accountNumber: '43', amountCents: 50_000, side: 'soll' },
        { accountNumber: '280', amountCents: 50_000, side: 'haben' },
      ],
      chartOfAccounts,
    )
    expect(swapped.fullyCorrect).toBe(false)
    expect(swapped.bookingOk).toBe(true)
  })

  it('bewertet contradictory und no-solution nicht automatisch', () => {
    for (const task of COURSE_UNSOLVED_TASKS) {
      expect(isAutoGradable(task)).toBe(false)
      expect(task.expectedLines).toEqual([])
      expect(task.solution).toBeUndefined()
      const result = checkUnifiedBookingTask(
        task,
        [
          { accountNumber: '280', amountCents: 100, side: 'soll' },
          { accountNumber: '43', amountCents: 100, side: 'haben' },
        ],
        chartOfAccounts,
      )
      expect(result.autoGradable).toBe(false)
      expect(result.fullyCorrect).toBeNull()
    }
  })

  it('lehnt eine ungültige Zeilenantwort einer schlüsselreifen Aufgabe ab', () => {
    const task = getUnifiedLearningTask('lt-01')!
    const result = checkUnifiedBookingTask(
      task,
      [
        { accountNumber: '9999', amountCents: 50_000, side: 'soll' },
        { accountNumber: '43', amountCents: 50_000, side: 'haben' },
      ],
      chartOfAccounts,
    )
    expect(result.bookingOk).toBe(false)
    expect(result.fullyCorrect).toBe(false)
  })

  it('hält den Katalog aus lt-* plus Kursaufgaben', () => {
    expect(unifiedLearningCatalog.length).toBeGreaterThan(learningTasks.length + COURSE_UNSOLVED_TASKS.length)
    expect(unifiedLearningCatalog.some((task) => task.id.startsWith('ex-'))).toBe(true)
  })
})
