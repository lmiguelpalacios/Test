import { describe, expect, it } from 'vitest'
import { evaluateExpectedChoice, evaluateExpectedNumeric } from '../catalogCheck'
import { getLernzettel } from '../lernzettel'
import { CATALOG_EXERCISES } from './index'
import { leasingEconomicOwnerFromGrundmietanteil } from './leasingRule'

describe('40-%–90-%-Leasing-Regel', () => {
  it('ordnet Randwerte korrekt zu (≥ 40 % und ≤ 90 % → Geber)', () => {
    expect(leasingEconomicOwnerFromGrundmietanteil(40)).toBe('leasinggeber')
    expect(leasingEconomicOwnerFromGrundmietanteil(90)).toBe('leasinggeber')
    expect(leasingEconomicOwnerFromGrundmietanteil(50)).toBe('leasinggeber')
    expect(leasingEconomicOwnerFromGrundmietanteil(39.9)).toBe('leasingnehmer')
    expect(leasingEconomicOwnerFromGrundmietanteil(90.1)).toBe('leasingnehmer')
    expect(leasingEconomicOwnerFromGrundmietanteil(0)).toBe('leasingnehmer')
    expect(leasingEconomicOwnerFromGrundmietanteil(100)).toBe('leasingnehmer')
  })

  it('bildet ex-fl-02 und den Lernzettel mit ≥ 40 % bis ≤ 90 % ab', () => {
    const task = CATALOG_EXERCISES.find((item) => item.id === 'ex-fl-02')!
    expect(task.prompt).toMatch(/Vollamortisations-Leasing/)
    expect(task.explanation).toMatch(/≥ 40 % bis ≤ 90 %/)
    expect(task.explanation).toMatch(/< 40 % oder > 90 %/)
    expect(task.explanation).toMatch(/genau 40 %/)
    expect(task.explanation).not.toMatch(/≤ 40 %/)
    expect(task.explanation).not.toMatch(/> 40 % bis/)

    const correct = task.expectedChoice!.options.find(
      (option) => option.id === task.expectedChoice!.correctOptionId,
    )!
    expect(correct.label).toMatch(/< 40 % oder > 90 %/)
    expect(correct.label).toMatch(/≥ 40 % bis ≤ 90 %/)
    expect(correct.label).not.toMatch(/≤ 40 %/)

    const distractorGeber = task.expectedChoice!.options.find((option) => option.id === 'c')!
    expect(distractorGeber.label).toMatch(/≥ 40 % bis ≤ 90 %/)

    expect(
      evaluateExpectedChoice(task.expectedChoice!, task.expectedChoice!.correctOptionId).ok,
    ).toBe(true)
    expect(evaluateExpectedChoice(task.expectedChoice!, 'c').ok).toBe(false)

    const sheet = getLernzettel('fin-leasing-innen')!
    const corridor = sheet.rules.find((rule) => rule.title.includes('40-%'))!
    expect(corridor.kind).toBe('formula')
    if (corridor.kind === 'formula') {
      expect(corridor.note).toMatch(/≥ 40 % bis ≤ 90 %/)
      expect(corridor.note).toMatch(/genau 40 %/)
      expect(corridor.note).toMatch(/< 40 % oder > 90 %/)
      expect(corridor.note).not.toMatch(/> 40 % bis/)
    }
  })
})

describe('Lohmann-Ruchti ex-fl-05', () => {
  it('zählt zu Beginn von Jahr 2 fünf betriebsbereite Maschinen', () => {
    const task = CATALOG_EXERCISES.find((item) => item.id === 'ex-fl-05')!
    expect(task.prompt).toMatch(/4 identische Ausgangsmaschinen/)
    expect(task.prompt).toMatch(/Beginn von Jahr 2/)
    expect(task.explanation).toMatch(/4 · 10\.000/)
    expect(task.explanation).toMatch(/5 Maschinen/)
    expect(task.explanation).toMatch(/noch 3 Jahre/)
    expect(task.expectedNumeric?.value).toBe(5)
    expect(evaluateExpectedNumeric(task.expectedNumeric!, '5').ok).toBe(true)
    expect(evaluateExpectedNumeric(task.expectedNumeric!, '2').ok).toBe(false)
    expect(evaluateExpectedNumeric(task.expectedNumeric!, '4').ok).toBe(false)
  })
})
