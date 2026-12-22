import { describe, expect, it } from 'vitest'
import { chartOfAccounts } from '../../data/chart-of-accounts'
import { checkUnifiedBookingTask } from '../unifiedTasks'
import { evaluateExpectedChoice, evaluateExpectedNumeric } from '../catalogCheck'
import {
  buildPracticeCatalog,
  CATALOG_EXERCISES,
  EXERCISE_THEME_COUNT,
  EXERCISE_THEMES,
  hasValidExpectedChoice,
  hasValidExpectedLines,
  hasValidExpectedNumeric,
  isKeyReadySolution,
  keyReadySolutionKind,
} from './index'
import { claimCatalogTaskLocal } from '../../entitlements/freeCatalog'

const WAVE1_THEMES = [
  'degressiv-gwg',
  'vorratsbewertung',
  'wertberichtigung',
  'fremdwaehrung',
  'bewertung-gob',
  'ag-gewinnverwendung',
] as const

describe('key-ready Hilfsfunktionen', () => {
  it('erkennt gültige Numeric-, Choice- und Buchungsschlüssel', () => {
    expect(
      hasValidExpectedNumeric({ value: 12_000, unit: '€', tolerance: 0.01, decimals: 2 }),
    ).toBe(true)
    expect(hasValidExpectedNumeric({ value: Number.NaN, unit: '€' })).toBe(false)
    expect(hasValidExpectedNumeric({ value: 1, unit: '  ' })).toBe(false)

    expect(
      hasValidExpectedChoice({
        correctOptionId: 'a',
        options: [
          { id: 'a', label: 'Eins' },
          { id: 'b', label: 'Zwei' },
        ],
      }),
    ).toBe(true)
    expect(
      hasValidExpectedChoice({
        correctOptionId: 'x',
        options: [
          { id: 'a', label: 'Eins' },
          { id: 'b', label: 'Zwei' },
        ],
      }),
    ).toBe(false)

    expect(
      hasValidExpectedLines([
        { accountNumber: '650', side: 'soll', amountCents: 100 },
        { accountNumber: '071', side: 'haben', amountCents: 100 },
      ]),
    ).toBe(true)
    expect(hasValidExpectedLines([])).toBe(false)
  })

  it('verbindet validationStatus key-ready mit gültigem Schlüssel', () => {
    expect(
      isKeyReadySolution({
        validationStatus: 'key-ready',
        expectedLines: [],
        expectedNumeric: { value: 10, unit: '%' },
      }),
    ).toBe(true)
    expect(
      isKeyReadySolution({
        validationStatus: 'no-solution',
        expectedLines: [],
        expectedNumeric: { value: 10, unit: '%' },
      }),
    ).toBe(false)
    expect(
      isKeyReadySolution({
        validationStatus: 'key-ready',
        expectedLines: [],
      }),
    ).toBe(false)
  })
})

describe('expectedNumeric / expectedChoice Bewertung', () => {
  it('akzeptiert Komma, Punkt, Rundung und Toleranz', () => {
    const expected = { value: 1_980, unit: '€', tolerance: 0.01, decimals: 2 }
    expect(evaluateExpectedNumeric(expected, '1980').ok).toBe(true)
    expect(evaluateExpectedNumeric(expected, '1980,00').ok).toBe(true)
    expect(evaluateExpectedNumeric(expected, '1980.00').ok).toBe(true)
    expect(evaluateExpectedNumeric(expected, '1980,009').ok).toBe(true)
    expect(evaluateExpectedNumeric(expected, '1979,98').ok).toBe(false)
    expect(evaluateExpectedNumeric(expected, 'abc').ok).toBe(false)
    expect(evaluateExpectedNumeric(expected, '').ok).toBe(false)
  })

  it('wertet Multiple-Choice positiv und negativ aus', () => {
    const expected = {
      correctOptionId: 'richtig',
      options: [
        { id: 'richtig', label: 'Korrekt' },
        { id: 'falsch', label: 'Falsch' },
      ],
    }
    expect(evaluateExpectedChoice(expected, 'richtig').ok).toBe(true)
    expect(evaluateExpectedChoice(expected, 'falsch').ok).toBe(false)
    expect(evaluateExpectedChoice(expected, '').ok).toBe(false)
    const ok = evaluateExpectedChoice(expected, 'richtig', 'Weil …')
    expect(ok.explanation).toContain('Weil')
  })
})

describe('Welle-1 Katalogthemen', () => {
  it('liefert die erweiterte Themenanzahl dynamisch', () => {
    expect(EXERCISE_THEMES).toHaveLength(EXERCISE_THEME_COUNT)
    expect(EXERCISE_THEME_COUNT).toBe(13)
    expect(EXERCISE_THEMES.map((theme) => theme.id)).toEqual(
      expect.arrayContaining([...WAVE1_THEMES, 'grundlagen', 'komplex']),
    )
  })

  it('hält mindestens fünf key-ready Aufgaben je Kern-Thema und sechs für neue Themen', () => {
    for (const themeId of ['degressiv-gwg', 'vorratsbewertung', 'wertberichtigung', 'fremdwaehrung']) {
      const ready = CATALOG_EXERCISES.filter(
        (task) => task.themeId === themeId && isKeyReadySolution(task),
      )
      expect(ready.length, themeId).toBeGreaterThanOrEqual(5)
    }
    for (const themeId of ['bewertung-gob', 'ag-gewinnverwendung']) {
      const ready = CATALOG_EXERCISES.filter(
        (task) => task.themeId === themeId && isKeyReadySolution(task),
      )
      expect(ready.length, themeId).toBeGreaterThanOrEqual(6)
    }
  })

  it('lässt bestehende no-solution-/contradictory-IDs unangetastet', () => {
    const preserved = [
      'ex-d-01',
      'ex-v-01',
      'ex-wb-01',
      'ex-wb-02',
      'ex-f-01',
    ]
    for (const id of preserved) {
      const task = CATALOG_EXERCISES.find((item) => item.id === id)
      expect(task, id).toBeTruthy()
      expect(task!.validationStatus).not.toBe('key-ready')
      expect(task!.expectedLines).toEqual([])
    }
  })

  it('prüft alle neuen key-ready Buchungen auf Konten und Ausgleich', () => {
    const numbers = new Set(chartOfAccounts.map((account) => account.number))
    const wave1 = CATALOG_EXERCISES.filter((task) =>
      WAVE1_THEMES.includes(task.themeId as (typeof WAVE1_THEMES)[number]),
    )
    for (const task of wave1) {
      if (!isKeyReadySolution(task)) continue
      const kind = keyReadySolutionKind(task)
      expect(kind, task.id).not.toBeNull()
      for (const account of task.relevantAccounts) {
        expect(numbers.has(account), `${task.id} ${account}`).toBe(true)
      }
      if (kind === 'booking') {
        const soll = task.expectedLines
          .filter((line) => line.side === 'soll')
          .reduce((sum, line) => sum + line.amountCents, 0)
        const haben = task.expectedLines
          .filter((line) => line.side === 'haben')
          .reduce((sum, line) => sum + line.amountCents, 0)
        expect(soll, task.id).toBe(haben)
        expect(soll, task.id).toBeGreaterThan(0)
        const practice = buildPracticeCatalog().find((item) => item.id === task.id)!
        const result = checkUnifiedBookingTask(practice, practice.expectedLines, chartOfAccounts)
        expect(result.fullyCorrect, task.id).toBe(true)
      }
      if (kind === 'numeric') {
        expect(hasValidExpectedNumeric(task.expectedNumeric)).toBe(true)
        expect(evaluateExpectedNumeric(task.expectedNumeric!, String(task.expectedNumeric!.value)).ok).toBe(
          true,
        )
      }
      if (kind === 'choice') {
        expect(hasValidExpectedChoice(task.expectedChoice)).toBe(true)
        expect(
          evaluateExpectedChoice(task.expectedChoice!, task.expectedChoice!.correctOptionId).ok,
        ).toBe(true)
      }
    }
  })

  it('gated Free weiterhin pro themeId auch für neue Themen', () => {
    const first = claimCatalogTaskLocal('free', {}, 'bewertung-gob', 'ex-gob-01')
    expect(first.result.allowed).toBe(true)
    const blocked = claimCatalogTaskLocal('free', first.nextOpens, 'bewertung-gob', 'ex-gob-02')
    expect(blocked.result.allowed).toBe(false)
    expect(blocked.result.reason).toBe('category_limit')
    const other = claimCatalogTaskLocal('free', first.nextOpens, 'ag-gewinnverwendung', 'ex-ag-01')
    expect(other.result.allowed).toBe(true)
  })
})
