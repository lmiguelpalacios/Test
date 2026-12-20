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
import {
  VAT_BOOKING_OMITTED_NOTE,
  type GeneratorTemplateId,
  type GeneratorVatCase,
} from './types'

const FORBIDDEN_OHNE_WORDING = [
  'steuerfrei',
  'ohne Umsatzsteuer',
  'ohne USt',
  'keine Vorsteuer',
] as const

const EXPECTED_ACCOUNTS: Record<
  GeneratorTemplateId,
  { ohne: string[]; mit?: string[] }
> = {
  bank_receivable: { ohne: ['280', '240'] },
  liability_swap: { ohne: ['44', '42'] },
  machine_credit: { ohne: ['071', '44'] },
  loan_repay: { ohne: ['42', '280'] },
  private_deposit: { ohne: ['280', '3001'] },
  office_cash: { ohne: ['680', '282'] },
  rent_bank: { ohne: ['670', '280'], mit: ['670', '260', '280'] },
  repair_credit: { ohne: ['613', '44'], mit: ['613', '260', '44'] },
  goods_purchase: { ohne: ['608', '44'], mit: ['608', '260', '44'] },
  energy_bank: { ohne: ['605', '280'], mit: ['605', '260', '280'] },
  goods_sale: { ohne: ['240', '501'], mit: ['240', '501', '480'] },
  products_sale: { ohne: ['240', '500'], mit: ['240', '500', '480'] },
}

function seqRandom(values: number[]): () => number {
  let i = 0
  return () => {
    const value = values[i] ?? 0
    i += 1
    return value
  }
}

function userFacingText(title: string, prompt: string, amountKind: string): string {
  return `${title}\n${prompt}\n${amountKind}`
}

describe('Ultra generator templates', () => {
  it('lists all 12 templates with explicit ohne/mit cases', () => {
    const listed = listGeneratorTemplates()
    expect(listed.length).toBe(12)
    expect(GENERATOR_TEMPLATES.length).toBe(12)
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

  it('maps every template to the documented key-ready accounts', () => {
    for (const template of GENERATOR_TEMPLATES) {
      const expected = EXPECTED_ACCOUNTS[template.id]
      expect(expected, template.id).toBeDefined()
      for (const vatCase of template.vatCases) {
        const built = template.build({
          netCents: template.netChoicesCents[0]!,
          vatCase,
        })
        const want = vatCase === 'mit' ? expected.mit : expected.ohne
        expect(want, `${template.id}/${vatCase}`).toBeDefined()
        expect([...built.relevantAccounts].sort()).toEqual([...(want ?? [])].sort())
      }
    }
  })

  it('validates every template × supported vatCase × amount before show', () => {
    for (const template of GENERATOR_TEMPLATES) {
      for (const vatCase of template.vatCases) {
        for (const netCents of template.netChoicesCents) {
          const built = template.build({ netCents, vatCase })
          const check = validateGeneratedExercise(
            built.expectedLines,
            vatCase,
            template.eventKind,
          )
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

  it('ohne never includes 260/480; mit uses the matching tax account', () => {
    for (const template of GENERATOR_TEMPLATES) {
      for (const vatCase of template.vatCases) {
        const netCents = template.netChoicesCents[0]!
        const built = template.build({ netCents, vatCase })
        const taxLines = built.expectedLines.filter((line) =>
          isTaxLineAccount(line.accountNumber),
        )
        if (vatCase === 'ohne') {
          expect(taxLines, template.id).toHaveLength(0)
        } else if (template.eventKind === 'purchase') {
          expect(taxLines.map((line) => line.accountNumber)).toEqual(['260'])
        } else if (template.eventKind === 'sale') {
          expect(taxLines.map((line) => line.accountNumber)).toEqual(['480'])
        }
      }
    }
  })

  it('ohne wording states that the USt booking is not considered', () => {
    for (const template of GENERATOR_TEMPLATES) {
      if (!template.vatCases.includes('ohne')) continue
      const built = template.build({
        netCents: template.netChoicesCents[0]!,
        vatCase: 'ohne',
      })
      const text = userFacingText(built.title, built.prompt, built.amountKind)
      expect(built.prompt, template.id).toContain(VAT_BOOKING_OMITTED_NOTE)
      expect(built.amountKind, template.id).toBe('aufgabenbetrag')
      for (const phrase of FORBIDDEN_OHNE_WORDING) {
        expect(text.toLowerCase(), `${template.id}: ${phrase}`).not.toContain(
          phrase.toLowerCase(),
        )
      }
    }
  })
})

describe('validateGeneratedExercise tax accounts', () => {
  it('rejects a purchase booking that uses Umsatzsteuer 480', () => {
    const check = validateGeneratedExercise(
      [
        { accountNumber: '608', side: 'soll', amountCents: 100000 },
        { accountNumber: '480', side: 'soll', amountCents: 19000 },
        { accountNumber: '44', side: 'haben', amountCents: 119000 },
      ],
      'mit',
      'purchase',
    )
    expect(check.ok).toBe(false)
    expect(check.issues.some((issue) => issue.includes('480'))).toBe(true)
  })

  it('rejects a sales booking that uses Vorsteuer 260', () => {
    const check = validateGeneratedExercise(
      [
        { accountNumber: '240', side: 'soll', amountCents: 119000 },
        { accountNumber: '501', side: 'haben', amountCents: 100000 },
        { accountNumber: '260', side: 'haben', amountCents: 19000 },
      ],
      'mit',
      'sale',
    )
    expect(check.ok).toBe(false)
    expect(check.issues.some((issue) => issue.includes('260'))).toBe(true)
  })

  it('rejects the illegal combination of 260 and 480', () => {
    const purchase = validateGeneratedExercise(
      [
        { accountNumber: '608', side: 'soll', amountCents: 100000 },
        { accountNumber: '260', side: 'soll', amountCents: 19000 },
        { accountNumber: '480', side: 'haben', amountCents: 19000 },
        { accountNumber: '44', side: 'haben', amountCents: 100000 },
      ],
      'mit',
      'purchase',
    )
    const sale = validateGeneratedExercise(
      [
        { accountNumber: '240', side: 'soll', amountCents: 119000 },
        { accountNumber: '260', side: 'soll', amountCents: 19000 },
        { accountNumber: '501', side: 'haben', amountCents: 100000 },
        { accountNumber: '480', side: 'haben', amountCents: 38000 },
      ],
      'mit',
      'sale',
    )
    expect(purchase.ok).toBe(false)
    expect(sale.ok).toBe(false)
    expect(purchase.issues.some((issue) => issue.includes('kombinieren'))).toBe(true)
    expect(sale.issues.some((issue) => issue.includes('kombinieren'))).toBe(true)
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
        result.exercise.eventKind,
      )
      expect(check.ok).toBe(true)
      if (vatCase === 'ohne') {
        expect(result.exercise.prompt).toContain(VAT_BOOKING_OMITTED_NOTE)
      }
    }
  })

  it('covers all 12 templates in each supported USt case', () => {
    for (const template of GENERATOR_TEMPLATES) {
      for (const vatCase of template.vatCases) {
        const result = generateExercise({
          templateId: template.id,
          vatCase,
          random: () => 0,
        })
        expect(result.ok, `${template.id}/${vatCase}`).toBe(true)
        if (!result.ok) continue
        expect(result.exercise.templateId).toBe(template.id)
        expect(result.exercise.vatMode).toBe(vatCase)
        expect(result.exercise.eventKind).toBe(template.eventKind)
      }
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
      expect(ohne.exercise.prompt).toContain(VAT_BOOKING_OMITTED_NOTE)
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
