import { describe, expect, it } from 'vitest'
import { evaluateExpectedChoice, evaluateExpectedNumeric } from '../catalogCheck'
import { claimCatalogTaskLocal } from '../../entitlements/freeCatalog'
import {
  CATALOG_EXERCISES,
  hasValidExpectedChoice,
  hasValidExpectedNumeric,
  isAbiturThemeId,
  isKeyReadySolution,
  keyReadySolutionKind,
} from './index'
import { ABITUR_CATALOG_EXERCISES } from './exercises.abitur'

const EXPECTED_IDS = [
  'ex-abi-01a',
  'ex-abi-01b',
  'ex-abi-01c',
  'ex-abi-02a',
  'ex-abi-02b',
  'ex-abi-02c',
  'ex-abi-03a',
  'ex-abi-03b',
  'ex-abi-04a',
  'ex-abi-04b',
  'ex-abi-05a',
  'ex-abi-05b',
  'ex-abi-06a',
  'ex-abi-06b',
  'ex-abi-07',
  'ex-abi-08a',
  'ex-abi-08b',
  'ex-abi-09a',
  'ex-abi-09b',
  'ex-abi-10a',
  'ex-abi-10b',
] as const

describe('Original-Abituraufgaben BWL BW', () => {
  it('liefert die erwarteten Teilaufgaben als Katalogübungen', () => {
    expect(ABITUR_CATALOG_EXERCISES.map((task) => task.id)).toEqual([...EXPECTED_IDS])
    expect(CATALOG_EXERCISES.filter((task) => isAbiturThemeId(task.themeId))).toHaveLength(
      EXPECTED_IDS.length,
    )
  })

  it('hält alle Abituraufgaben key-ready und spoilerfrei', () => {
    for (const task of ABITUR_CATALOG_EXERCISES) {
      expect(task.themeId).toBe('abitur-bwl-bw')
      expect(task.vatMode).toBe('ohne')
      expect(task.amountKind).toBe('ohne USt')
      expect(task.validationStatus).toBe('key-ready')
      expect(task.relevantAccounts).toEqual([])
      expect(task.expectedLines).toEqual([])
      expect(isKeyReadySolution(task), task.id).toBe(true)
      expect(task.sourceRef).toMatch(/BW Abitur .+ · FibuFlow originär/)
      expect(task.prompt.length).toBeGreaterThan(40)
      expect(task.explanation?.length ?? 0).toBeGreaterThan(40)

      const kind = keyReadySolutionKind(task)
      expect(kind, task.id).not.toBeNull()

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

  it('prüft die verifizierten Lösungswerte', () => {
    const byId = Object.fromEntries(ABITUR_CATALOG_EXERCISES.map((task) => [task.id, task]))
    expect(byId['ex-abi-01a']?.expectedNumeric?.value).toBe(185_000)
    expect(byId['ex-abi-01c']?.expectedNumeric?.value).toBe(10)
    expect(byId['ex-abi-02a']?.expectedNumeric?.value).toBe(74_400)
    expect(byId['ex-abi-02c']?.expectedNumeric?.value).toBe(114_600)
    expect(byId['ex-abi-03a']?.expectedNumeric?.value).toBe(1_621_500)
    expect(byId['ex-abi-03b']?.expectedNumeric?.value).toBe(17_500)
    expect(byId['ex-abi-04a']?.expectedNumeric?.value).toBe(3.53)
    expect(byId['ex-abi-05a']?.expectedNumeric?.value).toBe(1_700_000)
    expect(byId['ex-abi-05b']?.expectedNumeric?.value).toBe(5)
    expect(byId['ex-abi-06a']?.expectedNumeric?.value).toBe(230_000)
    expect(byId['ex-abi-06b']?.expectedNumeric?.value).toBe(253_000)
    expect(byId['ex-abi-08a']?.expectedNumeric?.value).toBe(165_021)
    expect(byId['ex-abi-09a']?.expectedNumeric?.value).toBe(84_000)
    expect(byId['ex-abi-09b']?.expectedNumeric?.value).toBe(77_000)
    expect(byId['ex-abi-10a']?.expectedNumeric?.value).toBe(8)

    expect(
      byId['ex-abi-01b']?.expectedChoice?.options.find(
        (option) => option.id === byId['ex-abi-01b']!.expectedChoice!.correctOptionId,
      )?.label,
    ).toBe(
      'Ja – freie Kapazität (1.500 Stk.) vorhanden und positiver Stück-DB von 18,50 €/Stk.',
    )
    expect(
      byId['ex-abi-02b']?.expectedChoice?.options.find(
        (option) => option.id === byId['ex-abi-02b']!.expectedChoice!.correctOptionId,
      )?.label,
    ).toBe('EM-80 (350 €/h) → EM-100 (328 €/h) → EM-50 (220 €/h)')
  })

  it('gated Free eine Aufgabe pro Abitur-Thema', () => {
    const first = claimCatalogTaskLocal('free', {}, 'abitur-bwl-bw', 'ex-abi-01a')
    expect(first.result.allowed).toBe(true)
    const blocked = claimCatalogTaskLocal('free', first.nextOpens, 'abitur-bwl-bw', 'ex-abi-01b')
    expect(blocked.result.allowed).toBe(false)
    expect(blocked.result.reason).toBe('category_limit')
    const other = claimCatalogTaskLocal('free', first.nextOpens, 'klr-grundlagen', 'ex-kg-01')
    expect(other.result.allowed).toBe(true)
  })
})
