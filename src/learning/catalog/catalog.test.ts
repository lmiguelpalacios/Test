import { describe, expect, it } from 'vitest'
import { chartOfAccounts } from '../../data/chart-of-accounts'
import { learningTasks } from '../../data/learning-tasks'
import { createEmptyLearningState } from '../../data/learning-tasks'
import { checkUnifiedBookingTask } from '../unifiedTasks'
import {
  assertOhneUstIntegrity,
  buildPracticeCatalog,
  buildThemeSummaries,
  CATALOG_EXERCISES,
  EXERCISE_THEMES,
  filterPracticeTasks,
} from './index'

describe('Übungskatalog', () => {
  it('liefert elf Themen', () => {
    expect(EXERCISE_THEMES).toHaveLength(11)
    expect(EXERCISE_THEMES[0]?.id).toBe('grundlagen')
    expect(EXERCISE_THEMES[10]?.id).toBe('komplex')
  })

  it('hält lt-01…lt-15 und erweitert ohne ID-Duplikate', () => {
    const catalog = buildPracticeCatalog(true)
    const ids = catalog.map((task) => task.id)
    expect(ids.filter((id) => id.startsWith('lt-'))).toEqual(learningTasks.map((task) => task.id))
    expect(new Set(ids).size).toBe(ids.length)
    expect(catalog.length).toBeGreaterThanOrEqual(100)
  })

  it('ordnet jedes Thema mindestens eine Aufgabe zu', () => {
    const summaries = buildThemeSummaries(true, createEmptyLearningState())
    expect(summaries).toHaveLength(11)
    for (const summary of summaries) {
      expect(summary.taskCount).toBeGreaterThan(0)
    }
  })

  it('lässt ohne-USt-Schlüssel keine Steuerkonten zu', () => {
    expect(assertOhneUstIntegrity()).toEqual([])
  })

  it('filtert nach USt, Schwierigkeit und Typ', () => {
    const catalog = buildPracticeCatalog(true)
    const ohne = filterPracticeTasks(catalog, { vatMode: 'ohne' })
    expect(ohne.length).toBeGreaterThan(0)
    expect(ohne.every((task) => task.vatMode === 'ohne')).toBe(true)

    const booking = filterPracticeTasks(catalog, { exerciseType: 'booking', difficulty: 'leicht' })
    expect(booking.every((task) => task.exerciseType === 'booking' && task.difficulty === 'leicht')).toBe(
      true,
    )
  })

  it('bewertet schlüsselreife Mehrzeiler gegen expectedLines', () => {
    const task = CATALOG_EXERCISES.find((item) => item.id === 'ex-w-01')
    expect(task?.validationStatus).toBe('key-ready')
    expect(task?.expectedLines.length).toBeGreaterThan(2)
    const practice = buildPracticeCatalog(true).find((item) => item.id === 'ex-w-01')!
    const ok = checkUnifiedBookingTask(practice, practice.expectedLines, chartOfAccounts)
    expect(ok.fullyCorrect).toBe(true)

    const bad = checkUnifiedBookingTask(
      practice,
      practice.expectedLines.map((line) => ({
        ...line,
        side: line.side === 'soll' ? 'haben' : 'soll',
      })),
      chartOfAccounts,
    )
    expect(bad.fullyCorrect).toBe(false)
  })

  it('bewertet contradictory und no-solution nicht', () => {
    for (const status of ['contradictory', 'no-solution'] as const) {
      const sample = CATALOG_EXERCISES.find((task) => task.validationStatus === status)!
      const practice = buildPracticeCatalog(true).find((task) => task.id === sample.id)!
      const result = checkUnifiedBookingTask(
        practice,
        [
          { accountNumber: '280', amountCents: 100, side: 'soll' },
          { accountNumber: '300', amountCents: 100, side: 'haben' },
        ],
        chartOfAccounts,
      )
      expect(result.autoGradable).toBe(false)
      expect(result.fullyCorrect).toBeNull()
    }
  })

  it('nutzt nur Konten aus dem Schulkontenrahmen', () => {
    const numbers = new Set(chartOfAccounts.map((account) => account.number))
    for (const task of CATALOG_EXERCISES) {
      for (const account of task.relevantAccounts) {
        expect(numbers.has(account), `${task.id} unknown ${account}`).toBe(true)
      }
      for (const line of task.expectedLines) {
        expect(numbers.has(line.accountNumber), `${task.id} line ${line.accountNumber}`).toBe(true)
      }
    }
  })
})
