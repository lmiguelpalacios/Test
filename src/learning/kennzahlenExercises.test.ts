import { describe, expect, it } from 'vitest'
import {
  emptyKennzahlenAnswer,
  evaluateKennzahlenExercise,
  KENNZAHLEN_EXERCISES,
  KENNZAHL_FORMULAS,
  kennzahlenDifficultyLabel,
  kennzahlenHint,
  miniBalanceIsBalanced,
  miniBalanceSum,
  miniGuvMatches,
  sheetStructureHolds,
  unknownKennzahlenAccounts,
} from './kennzahlenExercises'
import { formatDecimalDe } from './practiceNumbers'

describe('Kennzahlen-Übungskatalog', () => {
  it('deckt alle geforderten Kennzahlen mit mindestens acht Aufgaben ab', () => {
    expect(KENNZAHLEN_EXERCISES.length).toBeGreaterThanOrEqual(10)
    const covered = new Set(KENNZAHLEN_EXERCISES.map((task) => task.kennzahl))
    for (const id of Object.keys(KENNZAHL_FORMULAS)) {
      expect(covered.has(id as keyof typeof KENNZAHL_FORMULAS), id).toBe(true)
    }
    expect(KENNZAHLEN_EXERCISES.some((task) => task.difficulty === 'leicht')).toBe(true)
    expect(KENNZAHLEN_EXERCISES.some((task) => task.difficulty === 'schwer')).toBe(true)
  })

  it('hält Mini-Bilanzen, GuV und Schulkonten konsistent', () => {
    for (const task of KENNZAHLEN_EXERCISES) {
      expect(miniBalanceIsBalanced(task.bilanz), task.id).toBe(true)
      expect(sheetStructureHolds(task.bilanz), task.id).toBe(true)
      expect(unknownKennzahlenAccounts(task), task.id).toEqual([])
      expect(task.denominatorCents).toBeGreaterThan(0)
      expect(task.prompt.length).toBeGreaterThan(40)
      expect(task.explanation.length).toBeGreaterThan(40)
      if (task.guv) expect(miniGuvMatches(task.guv), task.id).toBe(true)
    }
    expect(miniBalanceSum(KENNZAHLEN_EXERCISES[0]!.bilanz)).toBe(10_000_000)
  })

  it('prüft die hinterlegten Formeln gegen die Mini-Daten', () => {
    const byId = Object.fromEntries(KENNZAHLEN_EXERCISES.map((task) => [task.id, task]))
    expect(byId['kz-01']?.roundedPercent).toBe(55)
    expect(byId['kz-02']?.roundedPercent).toBe(45)
    expect(byId['kz-03']?.roundedPercent).toBe(81.8)
    expect(byId['kz-04']?.roundedPercent).toBe(60)
    expect(byId['kz-05']?.roundedPercent).toBe(212.5)
    expect(byId['kz-06']?.roundedPercent).toBe(33.3)
    expect(byId['kz-07']?.roundedPercent).toBe(280)
    expect(byId['kz-08']?.roundedPercent).toBe(133.3)
    expect(byId['kz-09']?.roundedPercent).toBe(49.1)
    expect(byId['kz-10']?.roundedPercent).toBe(18.3)
    expect(byId['kz-11']?.roundedPercent).toBe(15)
    expect(byId['kz-10']?.numeratorCents).toBe(2_200_000)
  })

  it('akzeptiert Komma, Punkt und die Rundungstoleranz', () => {
    const task = KENNZAHLEN_EXERCISES.find((item) => item.id === 'kz-03')!
    const base = {
      formulaId: task.kennzahl,
      interpretationId: task.expectedInterpretationId,
    }
    expect(evaluateKennzahlenExercise(task, { ...base, valueInput: '81,8' }).ok).toBe(true)
    expect(evaluateKennzahlenExercise(task, { ...base, valueInput: '81.8' }).ok).toBe(true)
    expect(evaluateKennzahlenExercise(task, { ...base, valueInput: '81,85' }).ok).toBe(true)
    expect(evaluateKennzahlenExercise(task, { ...base, valueInput: '81,6' }).ok).toBe(false)
    expect(evaluateKennzahlenExercise(task, { ...base, valueInput: 'abc' }).ok).toBe(false)
  })

  it('verlangt Formel, Wert und Deutung und liefert Rechenschritte', () => {
    for (const task of KENNZAHLEN_EXERCISES) {
      const digits = KENNZAHL_FORMULAS[task.kennzahl].unit === 'euro' ? 2 : 1
      const ok = evaluateKennzahlenExercise(task, {
        formulaId: task.kennzahl,
        valueInput: formatDecimalDe(task.roundedPercent, digits),
        interpretationId: task.expectedInterpretationId,
      })
      expect(ok.ok, task.id).toBe(true)
      if (KENNZAHL_FORMULAS[task.kennzahl].unit === 'euro') {
        expect(ok.steps.some((step) => step.includes('Cashflow') || step.includes('€'))).toBe(true)
      } else {
        expect(ok.steps.some((step) => step.includes('× 100'))).toBe(true)
      }

      const empty = evaluateKennzahlenExercise(task, emptyKennzahlenAnswer())
      expect(empty.ok, task.id).toBe(false)
    }
  })

  it('hat für alle kz-* Aufgaben ein nicht-leeres Schwierigkeitslabel', () => {
    expect(KENNZAHLEN_EXERCISES.length).toBeGreaterThanOrEqual(16)
    for (const task of KENNZAHLEN_EXERCISES) {
      const label = kennzahlenDifficultyLabel(task.difficulty)
      expect(label.trim().length, task.id).toBeGreaterThan(0)
      expect(label).not.toBe(' · ')
    }
    expect(kennzahlenDifficultyLabel(KENNZAHLEN_EXERCISES.find((t) => t.id === 'kz-06')!.difficulty)).toMatch(
      /Einfach|Mittel|Schwer/,
    )
    expect(kennzahlenDifficultyLabel(KENNZAHLEN_EXERCISES.find((t) => t.id === 'kz-12')!.difficulty)).toMatch(
      /Einfach|Mittel|Schwer/,
    )
  })

  it('deckt Cashflow, Intensitäten und Leverage ab', () => {
    const byId = Object.fromEntries(KENNZAHLEN_EXERCISES.map((task) => [task.id, task]))
    expect(byId['kz-13']?.kennzahl).toBe('cashflow')
    expect(byId['kz-13']?.roundedPercent).toBe(63_700)
    expect(byId['kz-14']?.kennzahl).toBe('anlagenintensitaet')
    expect(byId['kz-14']?.roundedPercent).toBe(40)
    expect(byId['kz-15']?.kennzahl).toBe('umlaufintensitaet')
    expect(byId['kz-15']?.roundedPercent).toBe(60)
    expect(byId['kz-16']?.kennzahl).toBe('leverage')
    expect(byId['kz-16']?.roundedPercent).toBe(15)
    expect(KENNZAHL_FORMULAS.cashflow.unit).toBe('euro')
    expect(kennzahlenHint(byId['kz-13']!)).toMatch(/Mittelzufluss|Abnutzung|Rückstellungen/i)
    expect(kennzahlenHint(byId['kz-16']!)).toMatch(/Leverage|Kreditzins|Gesamtrentabilität/i)
  })

  it('deckt Anlagendeckung, frische Umsatzrendite und maximalen Kreditspielraum ab', () => {
    const byId = Object.fromEntries(KENNZAHLEN_EXERCISES.map((task) => [task.id, task]))
    expect(byId['kz-17']?.kennzahl).toBe('deckungsgrad_b')
    expect(byId['kz-17']?.roundedPercent).toBe(140)
    expect(byId['kz-17']?.title).toMatch(/Anlagendeckungsgrad I\/II|Anlagendeckungsgrad I und II/)
    expect(byId['kz-18']?.kennzahl).toBe('umsatzrentabilitaet')
    expect(byId['kz-18']?.roundedPercent).toBe(8)
    expect(byId['kz-11']?.roundedPercent).toBe(15)
    expect(byId['kz-19']?.kennzahl).toBe('max_darlehen')
    expect(byId['kz-19']?.roundedPercent).toBe(66_666.67)
    expect(KENNZAHL_FORMULAS.max_darlehen.unit).toBe('euro')
    expect(KENNZAHL_FORMULAS.max_darlehen.expression).toBe(
      'D = EK / Ziel-EK-Quote − Gesamtkapital',
    )
    expect(kennzahlenHint(byId['kz-19']!)).toMatch(/Kreditspielraum|Eigenkapitalquote|Bilanzsumme/i)
    expect(byId['kz-19']?.formulaChoices.map((choice) => choice.id)).toEqual(
      expect.arrayContaining(['max_darlehen', 'eigenkapitalquote', 'verschuldungsgrad']),
    )
  })

  it('verrät bei falscher Antwort weder Prozentlösung noch Erklärung', () => {
    const task = KENNZAHLEN_EXERCISES.find((item) => item.id === 'kz-01')!
    const wrong = evaluateKennzahlenExercise(task, {
      formulaId: task.kennzahl,
      valueInput: '12,0',
      interpretationId: task.expectedInterpretationId,
    })
    expect(wrong.ok).toBe(false)
    expect(wrong.explanation).toBe('')
    expect(wrong.steps).toEqual([])
    expect(wrong.hint).toBe(kennzahlenHint(task))
    const leaked = `${wrong.feedback}\n${wrong.hint ?? ''}\n${wrong.steps.join('\n')}\n${wrong.explanation}`
    expect(leaked).not.toContain('55,0')
    expect(leaked).not.toMatch(/55\.000/)
    expect(leaked).not.toContain(task.explanation)
  })

  it('verrät bei falschem Cashflow (kz-13) weder Wert noch Formel noch Erklärung', () => {
    const task = KENNZAHLEN_EXERCISES.find((item) => item.id === 'kz-13')!
    const wrong = evaluateKennzahlenExercise(task, {
      formulaId: task.kennzahl,
      valueInput: '42000',
      interpretationId: task.expectedInterpretationId,
    })
    expect(wrong.ok).toBe(false)
    expect(wrong.explanation).toBe('')
    expect(wrong.steps).toEqual([])
    const leaked = `${wrong.feedback}\n${wrong.hint ?? ''}\n${wrong.steps.join('\n')}\n${wrong.explanation}`
    expect(leaked).not.toContain('63.700')
    expect(leaked).not.toContain('63700')
    expect(leaked).not.toContain(task.explanation)
    expect(leaked).not.toContain(KENNZAHL_FORMULAS.cashflow.expression ?? '')
    expect(leaked).not.toContain(KENNZAHL_FORMULAS.cashflow.numerator)

    const right = evaluateKennzahlenExercise(task, {
      formulaId: task.kennzahl,
      valueInput: '63700',
      interpretationId: task.expectedInterpretationId,
    })
    expect(right.ok).toBe(true)
    expect(right.explanation).toBe(task.explanation)
    expect(right.steps.length).toBeGreaterThan(0)
    expect(right.steps.join(' ')).toMatch(/63\.700|Cashflow/)
  })

  it('verrät bei falscher Formel weder Zähler/Nenner noch das Ergebnis', () => {
    for (const task of KENNZAHLEN_EXERCISES) {
      const formula = KENNZAHL_FORMULAS[task.kennzahl]
      const distractor = task.formulaChoices.find((choice) => choice.id !== task.kennzahl)!
      const wrong = evaluateKennzahlenExercise(task, {
        formulaId: distractor.id,
        valueInput: '12,0',
        interpretationId: task.expectedInterpretationId,
      })
      expect(wrong.ok, task.id).toBe(false)
      expect(wrong.explanation, task.id).toBe('')
      expect(wrong.steps, task.id).toEqual([])
      const leaked = `${wrong.feedback}\n${wrong.hint ?? ''}\n${wrong.steps.join('\n')}\n${wrong.explanation}`
      expect(leaked, `${task.id} numerator`).not.toContain(formula.numerator)
      expect(leaked, `${task.id} denominator`).not.toContain(formula.denominator)
      expect(leaked, `${task.id} title`).not.toContain(formula.title)
      expect(leaked, `${task.id} explanation`).not.toContain(task.explanation)
      const digits = formula.unit === 'euro' ? 2 : 1
      expect(leaked, `${task.id} result`).not.toContain(
        formatDecimalDe(task.roundedPercent, digits),
      )
    }
  })
})
