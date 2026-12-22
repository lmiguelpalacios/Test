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
  BESCHAFFUNG_MARKETING_THEME_IDS,
  INV_FIN_THEME_IDS,
  isBeschaffungMarketingThemeId,
  isInvFinThemeId,
  isKlrThemeId,
  keyReadySolutionKind,
  KLR_THEME_IDS,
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

const WAVE2_THEMES = KLR_THEME_IDS
const WAVE3_THEMES = INV_FIN_THEME_IDS
const WAVE4_THEMES = BESCHAFFUNG_MARKETING_THEME_IDS

describe('key-ready Hilfsfunktionen', () => {
  it('erkennt gültige Numeric-, Choice- und Buchungsschlüssel', () => {
    expect(
      hasValidExpectedNumeric({ value: 12_000, unit: '€', tolerance: 0.01, decimals: 2 }),
    ).toBe(true)
    expect(hasValidExpectedNumeric({ value: Number.NaN, unit: '€' })).toBe(false)
    expect(hasValidExpectedNumeric({ value: 1, unit: '  ' })).toBe(false)
    expect(hasValidExpectedNumeric({ value: 1, unit: '€', decimals: 5 })).toBe(false)
    expect(hasValidExpectedNumeric({ value: 1, unit: '€', decimals: -1 })).toBe(false)
    expect(hasValidExpectedNumeric({ value: 0, unit: '€', decimals: 2 })).toBe(true)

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
    expect(
      hasValidExpectedLines([
        { accountNumber: '650', side: 'soll', amountCents: 100 },
        { accountNumber: '071', side: 'haben', amountCents: 50 },
      ]),
    ).toBe(false)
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

  it('verrät bei falscher Zahl weder Wert noch Erklärung', () => {
    const expected = { value: 1_980, unit: '€', tolerance: 0.01, decimals: 2 }
    const explanation = 'Endbestand = 150 × 13,20 = 1.980,00 €.'
    const wrong = evaluateExpectedNumeric(expected, '1500', explanation)
    expect(wrong.ok).toBe(false)
    const leaked = `${wrong.feedback}\n${wrong.hint ?? ''}\n${wrong.steps.join('\n')}\n${wrong.explanation}`
    expect(leaked).not.toContain('1.980')
    expect(leaked).not.toContain('1980')
    expect(leaked).not.toContain(explanation)
    expect(wrong.explanation).toBe('')

    const right = evaluateExpectedNumeric(expected, '1980', explanation)
    expect(right.ok).toBe(true)
    expect(right.explanation).toBe(explanation)
    expect(right.steps.join(' ')).toContain('1.980')
  })

  it('wertet Multiple-Choice positiv und negativ aus', () => {
    const expected = {
      correctOptionId: 'richtig',
      options: [
        { id: 'richtig', label: 'Korrekt laut Schlüssel' },
        { id: 'falsch', label: 'Falsch' },
      ],
    }
    expect(evaluateExpectedChoice(expected, 'richtig').ok).toBe(true)
    expect(evaluateExpectedChoice(expected, 'falsch').ok).toBe(false)
    expect(evaluateExpectedChoice(expected, '').ok).toBe(false)
    const ok = evaluateExpectedChoice(expected, 'richtig', 'Weil …')
    expect(ok.explanation).toContain('Weil')
  })

  it('verrät bei falscher Choice weder Option noch Erklärung', () => {
    const expected = {
      correctOptionId: 'richtig',
      options: [
        { id: 'richtig', label: 'Korrekt laut Schlüssel' },
        { id: 'falsch', label: 'Falsch' },
      ],
    }
    const explanation = 'Die richtige Option lautet: Korrekt laut Schlüssel.'
    const wrong = evaluateExpectedChoice(expected, 'falsch', explanation)
    expect(wrong.ok).toBe(false)
    const leaked = `${wrong.feedback}\n${wrong.hint ?? ''}\n${wrong.steps.join('\n')}\n${wrong.explanation}`
    expect(leaked).not.toContain('Korrekt laut Schlüssel')
    expect(leaked).not.toContain(explanation)
    expect(wrong.explanation).toBe('')

    const right = evaluateExpectedChoice(expected, 'richtig', explanation)
    expect(right.ok).toBe(true)
    expect(right.explanation).toBe(explanation)
    expect(right.steps.join(' ')).toContain('Korrekt laut Schlüssel')
  })
})

describe('Welle-1 Katalogthemen', () => {
  it('liefert die erweiterte Themenanzahl dynamisch', () => {
    expect(EXERCISE_THEMES).toHaveLength(EXERCISE_THEME_COUNT)
    expect(EXERCISE_THEME_COUNT).toBe(30)
    expect(EXERCISE_THEMES.map((theme) => theme.id)).toEqual(
      expect.arrayContaining([
        ...WAVE1_THEMES,
        ...WAVE2_THEMES,
        ...WAVE3_THEMES,
        ...WAVE4_THEMES,
        'grundlagen',
        'komplex',
      ]),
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

  it('bildet § 150 Abs. 2 AktG mit Kapitalrücklage und Verlustvortrag ab', () => {
    const base = CATALOG_EXERCISES.find((task) => task.id === 'ex-ag-01')!
    expect(base.prompt).toMatch(/Kapitalrücklage nach § 272 Abs\. 2 Nr\. 1–3 HGB = 0/)
    expect(base.prompt).toMatch(/Verlustvortrag = 0/)
    expect(base.explanation).toMatch(/§ 150 Abs\. 2 AktG/)
    expect(base.explanation).toMatch(/272 Abs\. 2 Nr\. 1–3/)
    expect(base.expectedNumeric?.value).toBe(4_000)

    const withKr = CATALOG_EXERCISES.find((task) => task.id === 'ex-ag-08')!
    expect(withKr.expectedNumeric?.value).toBe(1_000)
    expect(withKr.prompt).toMatch(/Kapitalrücklage nach § 272 Abs\. 2 Nr\. 1–3 HGB 14\.000/)
    expect(evaluateExpectedNumeric(withKr.expectedNumeric!, '1000').ok).toBe(true)

    const withVerlust = CATALOG_EXERCISES.find((task) => task.id === 'ex-ag-09')!
    expect(withVerlust.expectedNumeric?.value).toBe(2_000)
    expect(withVerlust.prompt).toMatch(/Verlustvortrag 10\.000/)
    expect(evaluateExpectedNumeric(withVerlust.expectedNumeric!, '2000').ok).toBe(true)

    const full = CATALOG_EXERCISES.find((task) => task.id === 'ex-ag-10')!
    expect(full.expectedNumeric?.value).toBe(0)
    expect(evaluateExpectedNumeric(full.expectedNumeric!, '0').ok).toBe(true)
    expect(evaluateExpectedNumeric(full.expectedNumeric!, '1250').ok).toBe(false)
  })

  it('prüft alle Welle-2-KLR-Aufgaben spoilerfrei und key-ready', () => {
    const wave2 = CATALOG_EXERCISES.filter((task) => isKlrThemeId(task.themeId))
    expect(wave2).toHaveLength(36)
    for (const themeId of WAVE2_THEMES) {
      const ready = wave2.filter((task) => task.themeId === themeId && isKeyReadySolution(task))
      expect(ready.length, themeId).toBeGreaterThanOrEqual(6)
      expect(ready.some((task) => keyReadySolutionKind(task) === 'numeric'), themeId).toBe(true)
      expect(ready.some((task) => keyReadySolutionKind(task) === 'choice'), themeId).toBe(true)
    }

    for (const task of wave2) {
      expect(isKeyReadySolution(task), task.id).toBe(true)
      const kind = keyReadySolutionKind(task)
      expect(kind, task.id).not.toBeNull()
      expect(task.relevantAccounts, task.id).toEqual([])
      expect(task.expectedLines, task.id).toEqual([])

      if (kind === 'numeric') {
        expect(hasValidExpectedNumeric(task.expectedNumeric)).toBe(true)
        const right = evaluateExpectedNumeric(
          task.expectedNumeric!,
          String(task.expectedNumeric!.value),
          task.explanation,
        )
        expect(right.ok, task.id).toBe(true)
        expect(right.explanation, task.id).toBe(task.explanation)

        const wrong = evaluateExpectedNumeric(
          task.expectedNumeric!,
          String(task.expectedNumeric!.value + 1000),
          task.explanation,
        )
        expect(wrong.ok, task.id).toBe(false)
        expect(wrong.explanation, task.id).toBe('')
        const leaked = `${wrong.feedback}\n${wrong.hint ?? ''}\n${wrong.steps.join('\n')}`
        expect(leaked, task.id).not.toContain(task.explanation ?? '___')
        expect(leaked, task.id).not.toContain(String(task.expectedNumeric!.value))
      }

      if (kind === 'choice') {
        expect(hasValidExpectedChoice(task.expectedChoice)).toBe(true)
        const right = evaluateExpectedChoice(
          task.expectedChoice!,
          task.expectedChoice!.correctOptionId,
          task.explanation,
        )
        expect(right.ok, task.id).toBe(true)

        const distractor = task.expectedChoice!.options.find(
          (option) => option.id !== task.expectedChoice!.correctOptionId,
        )!
        const wrong = evaluateExpectedChoice(
          task.expectedChoice!,
          distractor.id,
          task.explanation,
        )
        expect(wrong.ok, task.id).toBe(false)
        expect(wrong.explanation, task.id).toBe('')
        const leaked = `${wrong.feedback}\n${wrong.hint ?? ''}\n${wrong.steps.join('\n')}`
        expect(leaked, task.id).not.toContain(task.explanation ?? '___')
        expect(leaked, task.id).not.toContain(
          task.expectedChoice!.options.find(
            (option) => option.id === task.expectedChoice!.correctOptionId,
          )!.label,
        )
      }
    }
  })

  it('gated Free weiterhin pro themeId auch für KLR-Themen', () => {
    const first = claimCatalogTaskLocal('free', {}, 'klr-grundlagen', 'ex-kg-01')
    expect(first.result.allowed).toBe(true)
    const blocked = claimCatalogTaskLocal('free', first.nextOpens, 'klr-grundlagen', 'ex-kg-02')
    expect(blocked.result.allowed).toBe(false)
    expect(blocked.result.reason).toBe('category_limit')
    const other = claimCatalogTaskLocal('free', first.nextOpens, 'klr-abgrenzung', 'ex-ka-01')
    expect(other.result.allowed).toBe(true)
  })

  it('prüft alle Welle-3-Investitions-/Finanzierungsaufgaben spoilerfrei und key-ready', () => {
    const wave3 = CATALOG_EXERCISES.filter((task) => isInvFinThemeId(task.themeId))
    expect(wave3).toHaveLength(36)
    for (const themeId of WAVE3_THEMES) {
      const ready = wave3.filter((task) => task.themeId === themeId && isKeyReadySolution(task))
      expect(ready.length, themeId).toBeGreaterThanOrEqual(6)
      expect(ready.some((task) => keyReadySolutionKind(task) === 'numeric'), themeId).toBe(true)
      expect(ready.some((task) => keyReadySolutionKind(task) === 'choice'), themeId).toBe(true)
    }

    for (const task of wave3) {
      expect(isKeyReadySolution(task), task.id).toBe(true)
      const kind = keyReadySolutionKind(task)
      expect(kind, task.id).not.toBeNull()
      expect(task.relevantAccounts, task.id).toEqual([])
      expect(task.expectedLines, task.id).toEqual([])

      if (kind === 'numeric') {
        expect(hasValidExpectedNumeric(task.expectedNumeric)).toBe(true)
        const right = evaluateExpectedNumeric(
          task.expectedNumeric!,
          String(task.expectedNumeric!.value),
          task.explanation,
        )
        expect(right.ok, task.id).toBe(true)
        expect(right.explanation, task.id).toBe(task.explanation)

        const wrong = evaluateExpectedNumeric(
          task.expectedNumeric!,
          String(task.expectedNumeric!.value + 1000),
          task.explanation,
        )
        expect(wrong.ok, task.id).toBe(false)
        expect(wrong.explanation, task.id).toBe('')
        const leaked = `${wrong.feedback}\n${wrong.hint ?? ''}\n${wrong.steps.join('\n')}`
        expect(leaked, task.id).not.toContain(task.explanation ?? '___')
        expect(leaked, task.id).not.toContain(String(task.expectedNumeric!.value))
      }

      if (kind === 'choice') {
        expect(hasValidExpectedChoice(task.expectedChoice)).toBe(true)
        const right = evaluateExpectedChoice(
          task.expectedChoice!,
          task.expectedChoice!.correctOptionId,
          task.explanation,
        )
        expect(right.ok, task.id).toBe(true)

        const distractor = task.expectedChoice!.options.find(
          (option) => option.id !== task.expectedChoice!.correctOptionId,
        )!
        const wrong = evaluateExpectedChoice(
          task.expectedChoice!,
          distractor.id,
          task.explanation,
        )
        expect(wrong.ok, task.id).toBe(false)
        expect(wrong.explanation, task.id).toBe('')
        const leaked = `${wrong.feedback}\n${wrong.hint ?? ''}\n${wrong.steps.join('\n')}`
        expect(leaked, task.id).not.toContain(task.explanation ?? '___')
        expect(leaked, task.id).not.toContain(
          task.expectedChoice!.options.find(
            (option) => option.id === task.expectedChoice!.correctOptionId,
          )!.label,
        )
      }
    }
  })

  it('gated Free weiterhin pro themeId auch für Investition-Finanzierung-Themen', () => {
    const first = claimCatalogTaskLocal('free', {}, 'inv-statisch', 'ex-is-01')
    expect(first.result.allowed).toBe(true)
    const blocked = claimCatalogTaskLocal('free', first.nextOpens, 'inv-statisch', 'ex-is-02')
    expect(blocked.result.allowed).toBe(false)
    expect(blocked.result.reason).toBe('category_limit')
    const other = claimCatalogTaskLocal('free', first.nextOpens, 'inv-kapitalwert', 'ex-ik-01')
    expect(other.result.allowed).toBe(true)
  })

  it('prüft alle Welle-4-Beschaffungs-/Marketingaufgaben spoilerfrei und key-ready', () => {
    const wave4 = CATALOG_EXERCISES.filter((task) => isBeschaffungMarketingThemeId(task.themeId))
    expect(wave4).toHaveLength(30)
    for (const themeId of WAVE4_THEMES) {
      const ready = wave4.filter((task) => task.themeId === themeId && isKeyReadySolution(task))
      expect(ready.length, themeId).toBeGreaterThanOrEqual(6)
      expect(ready.some((task) => keyReadySolutionKind(task) === 'numeric'), themeId).toBe(true)
      expect(ready.some((task) => keyReadySolutionKind(task) === 'choice'), themeId).toBe(true)
    }

    for (const task of wave4) {
      expect(isKeyReadySolution(task), task.id).toBe(true)
      const kind = keyReadySolutionKind(task)
      expect(kind, task.id).not.toBeNull()
      expect(task.relevantAccounts, task.id).toEqual([])
      expect(task.expectedLines, task.id).toEqual([])

      if (kind === 'numeric') {
        expect(hasValidExpectedNumeric(task.expectedNumeric)).toBe(true)
        const right = evaluateExpectedNumeric(
          task.expectedNumeric!,
          String(task.expectedNumeric!.value),
          task.explanation,
        )
        expect(right.ok, task.id).toBe(true)
        expect(right.explanation, task.id).toBe(task.explanation)

        const wrong = evaluateExpectedNumeric(
          task.expectedNumeric!,
          String(task.expectedNumeric!.value + 1000),
          task.explanation,
        )
        expect(wrong.ok, task.id).toBe(false)
        expect(wrong.explanation, task.id).toBe('')
        const leaked = `${wrong.feedback}\n${wrong.hint ?? ''}\n${wrong.steps.join('\n')}`
        expect(leaked, task.id).not.toContain(task.explanation ?? '___')
        expect(leaked, task.id).not.toContain(String(task.expectedNumeric!.value))
      }

      if (kind === 'choice') {
        expect(hasValidExpectedChoice(task.expectedChoice)).toBe(true)
        const right = evaluateExpectedChoice(
          task.expectedChoice!,
          task.expectedChoice!.correctOptionId,
          task.explanation,
        )
        expect(right.ok, task.id).toBe(true)

        const distractor = task.expectedChoice!.options.find(
          (option) => option.id !== task.expectedChoice!.correctOptionId,
        )!
        const wrong = evaluateExpectedChoice(
          task.expectedChoice!,
          distractor.id,
          task.explanation,
        )
        expect(wrong.ok, task.id).toBe(false)
        expect(wrong.explanation, task.id).toBe('')
        const leaked = `${wrong.feedback}\n${wrong.hint ?? ''}\n${wrong.steps.join('\n')}`
        expect(leaked, task.id).not.toContain(task.explanation ?? '___')
        expect(leaked, task.id).not.toContain(
          task.expectedChoice!.options.find(
            (option) => option.id === task.expectedChoice!.correctOptionId,
          )!.label,
        )
      }
    }
  })

  it('gated Free weiterhin pro themeId auch für Beschaffung-Marketing-Themen', () => {
    const first = claimCatalogTaskLocal('free', {}, 'beschaffung-strategien', 'ex-bs-01')
    expect(first.result.allowed).toBe(true)
    const blocked = claimCatalogTaskLocal(
      'free',
      first.nextOpens,
      'beschaffung-strategien',
      'ex-bs-02',
    )
    expect(blocked.result.allowed).toBe(false)
    expect(blocked.result.reason).toBe('category_limit')
    const other = claimCatalogTaskLocal(
      'free',
      first.nextOpens,
      'marketing-marktforschung',
      'ex-mm-01',
    )
    expect(other.result.allowed).toBe(true)
  })

  it('unterscheidet kurz- und langfristige Fremdwährungsverbindlichkeiten nach § 256a HGB', () => {
    const kurz = CATALOG_EXERCISES.find((task) => task.id === 'ex-f-07')!
    expect(kurz.prompt).toMatch(/31\.12\.2026/)
    expect(kurz.prompt).toMatch(/Restlaufzeit/)
    expect(kurz.prompt).toMatch(/≤ 1 Jahr|höchstens einem Jahr|2 Monate/)
    expect(kurz.explanation).toMatch(/§ 256a HGB/)
    expect(kurz.expectedNumeric?.value).toBe(9_700)

    const lang = CATALOG_EXERCISES.find((task) => task.id === 'ex-f-12')!
    expect(lang.prompt).toMatch(/31\.12\.2026/)
    expect(lang.prompt).toMatch(/> 1 Jahr|3 Jahre/)
    expect(lang.explanation).toMatch(/§ 256a HGB/)
    expect(lang.explanation).toMatch(/Anschaffungskosten|unrealisierten Kursgewinn/)
    expect(lang.expectedNumeric?.value).toBe(19_000)
    expect(evaluateExpectedNumeric(lang.expectedNumeric!, '19000').ok).toBe(true)
    expect(evaluateExpectedNumeric(lang.expectedNumeric!, '18000').ok).toBe(false)

    for (const id of ['ex-f-08', 'ex-f-09', 'ex-f-11'] as const) {
      const task = CATALOG_EXERCISES.find((item) => item.id === id)!
      expect(task.prompt, id).toMatch(/Restlaufzeit|31\.12\.|Abschluss/)
    }
  })
})
