import { describe, expect, it } from 'vitest'
import { sameBookingLineSet, validateBookingLines } from '../../accounting/booking'
import { chartOfAccounts } from '../../data/chart-of-accounts'
import { isTaxLineAccount } from '../../accounting/vat'
import {
  generateExercise,
  generateValidatedExercise,
  listGeneratorTemplates,
} from './generate'
import { GENERATOR_TEMPLATES } from './templates'
import { validateGeneratedExercise } from './validateGenerated'
import type { GeneratorTemplateId, GeneratorVatCase } from './types'

function seqRandom(values: number[]): () => number {
  let i = 0
  return () => {
    const value = values[i] ?? 0
    i += 1
    return value
  }
}

describe('Ultra generator templates', () => {
  it('lists templates with explicit ohne/mit cases', () => {
    const listed = listGeneratorTemplates()
    expect(listed.length).toBe(GENERATOR_TEMPLATES.length)
    expect(listed.some((item) => item.vatCases.includes('ohne'))).toBe(true)
    expect(listed.some((item) => item.vatCases.includes('mit'))).toBe(true)
    for (const item of listed) {
      expect(item.vatCases.length).toBeGreaterThan(0)
    }
  })

  it('only uses Schulkontenrahmen account numbers', () => {
    const known = new Set(chartOfAccounts.map((account) => account.number))
    for (const template of GENERATOR_TEMPLATES) {
      for (const vatCase of template.vatCases) {
        for (const netCents of template.netChoicesCents) {
          const built = template.build({ netCents, vatCase })
          for (const number of built.relevantAccounts) {
            expect(known.has(number), `${template.id}/${vatCase}: ${number}`).toBe(
              true,
            )
          }
          for (const line of built.expectedLines) {
            expect(known.has(line.accountNumber)).toBe(true)
          }
        }
      }
    }
  })

  it('validates every template × vatCase × amount before show', () => {
    for (const template of GENERATOR_TEMPLATES) {
      for (const vatCase of template.vatCases) {
        for (const netCents of template.netChoicesCents) {
          const built = template.build({ netCents, vatCase })
          const check = validateGeneratedExercise(built.expectedLines, vatCase)
          expect(
            check.ok,
            `${template.id}/${vatCase}/${netCents}: ${check.issues.join('; ')}`,
          ).toBe(true)
          const booking = validateBookingLines(built.expectedLines, chartOfAccounts)
          expect(booking.ok).toBe(true)
        }
      }
    }
  })

  it('ohne never includes 260/480; mit always includes tax line', () => {
    for (const template of GENERATOR_TEMPLATES) {
      for (const vatCase of template.vatCases) {
        const netCents = template.netChoicesCents[0]!
        const built = template.build({ netCents, vatCase })
        const taxLines = built.expectedLines.filter((line) =>
          isTaxLineAccount(line.accountNumber),
        )
        if (vatCase === 'ohne') {
          expect(taxLines, template.id).toHaveLength(0)
        } else {
          expect(taxLines.length, template.id).toBeGreaterThan(0)
          expect(
            taxLines.every(
              (line) => line.accountNumber === '260' || line.accountNumber === '480',
            ),
          ).toBe(true)
        }
      }
    }
  })
})

describe('generateExercise', () => {
  it('returns a validated exercise for ohne and mit', () => {
    for (const vatCase of ['ohne', 'mit'] as GeneratorVatCase[]) {
      const result = generateValidatedExercise({
        vatCase,
        random: seqRandom([0, 0, 0, 0, 0, 0, 0, 0]),
      })
      expect(result.ok, vatCase).toBe(true)
      if (!result.ok) continue
      expect(result.exercise.vatMode).toBe(vatCase)
      expect(result.exercise.expectedLines.length).toBeGreaterThanOrEqual(2)
      const check = validateGeneratedExercise(
        result.exercise.expectedLines,
        result.exercise.vatMode,
      )
      expect(check.ok).toBe(true)
    }
  })

  it('can pin a template id', () => {
    const id: GeneratorTemplateId = 'goods_purchase'
    const ohne = generateExercise({
      templateId: id,
      vatCase: 'ohne',
      random: () => 0,
    })
    const mit = generateExercise({
      templateId: id,
      vatCase: 'mit',
      random: () => 0,
    })
    expect(ohne.ok && mit.ok).toBe(true)
    if (ohne.ok && mit.ok) {
      expect(ohne.exercise.templateId).toBe(id)
      expect(mit.exercise.templateId).toBe(id)
      expect(ohne.exercise.expectedLines.some((l) => l.accountNumber === '260')).toBe(
        false,
      )
      expect(mit.exercise.expectedLines.some((l) => l.accountNumber === '260')).toBe(
        true,
      )
      expect(
        sameBookingLineSet(
          ohne.exercise.expectedLines,
          mit.exercise.expectedLines,
        ),
      ).toBe(false)
    }
  })

  it('rejects template/vatCase mismatch', () => {
    const result = generateExercise({
      templateId: 'bank_receivable',
      vatCase: 'mit',
    })
    expect(result.ok).toBe(false)
  })

  it('grading key matches Phase-1 booking set semantics', () => {
    const result = generateExercise({
      templateId: 'products_sale',
      vatCase: 'mit',
      random: () => 0,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const shuffled = [...result.exercise.expectedLines].reverse()
    expect(sameBookingLineSet(shuffled, result.exercise.expectedLines)).toBe(true)
    const swapped = result.exercise.expectedLines.map((line) => ({
      ...line,
      side: line.side === 'soll' ? ('haben' as const) : ('soll' as const),
    }))
    expect(sameBookingLineSet(swapped, result.exercise.expectedLines)).toBe(false)
  })
})
