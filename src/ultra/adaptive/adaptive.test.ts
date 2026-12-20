import { describe, expect, it } from 'vitest'
import type { BookingLine } from '../../accounting/booking'
import { calculateTaxCents } from '../../accounting/vat'
import { diagnoseBookingLines } from '../diagnosis'
import { getTemplate } from '../generator'
import {
  SKILL_LABELS,
  TEMPLATE_SKILL_PROFILES,
  buildAttempt,
  emptySession,
  recommendNextTasks,
  recommendationToGeneratorOptions,
  recordAttempt,
  mitVatBookingNoun,
  ohneVatOmittedReason,
  skillsFromDiagnosisKinds,
  skillsForTemplateCase,
} from './index'

function line(
  accountNumber: string,
  side: 'soll' | 'haben',
  amountCents: number,
): BookingLine {
  return { accountNumber, side, amountCents }
}

const net = 10_000
const tax19 = calculateTaxCents(net, 19)
const gross19 = net + tax19

describe('skillsFromDiagnosisKinds', () => {
  it('maps side_swap to sides only', () => {
    expect(skillsFromDiagnosisKinds(['side_swap'])).toEqual(['sides'])
  })

  it('maps missing_vat with 260 to vat_input + amounts + structure', () => {
    const skills = skillsFromDiagnosisKinds(['missing_vat'], ['670', '260', '280'])
    expect(skills).toContain('vat_input')
    expect(skills).toContain('amounts')
    expect(skills).toContain('structure')
    expect(skills).not.toContain('vat_output')
  })

  it('maps missing_vat with 480 to vat_output', () => {
    const skills = skillsFromDiagnosisKinds(['missing_vat'], ['240', '501', '480'])
    expect(skills).toContain('vat_output')
    expect(skills).not.toContain('vat_input')
  })

  it('maps wrong_account using only provided relevant accounts', () => {
    const expense = skillsFromDiagnosisKinds(['wrong_account'], ['608', '44'])
    expect(expense).toContain('expense')
    const revenue = skillsFromDiagnosisKinds(['wrong_account'], ['240', '500'])
    expect(revenue).toContain('revenue')
    const products = skillsFromDiagnosisKinds(['wrong_account'], ['240', '501'])
    expect(products).toContain('revenue')
  })

  it('treats 240 Forderungen as balance_sheet, not revenue', () => {
    const skills = skillsFromDiagnosisKinds(['wrong_account'], ['280', '240'])
    expect(skills).toContain('balance_sheet')
    expect(skills).not.toContain('revenue')
  })

  it('never invents skills from empty unclear without accounts', () => {
    const skills = skillsFromDiagnosisKinds(['unclear'], [])
    expect(skills).toEqual([])
    expect(skills).not.toContain('balance_sheet')
  })

  it('unclear with no account info returns no invented balance_sheet skill', () => {
    expect(skillsFromDiagnosisKinds(['unclear'])).toEqual([])
    expect(skillsFromDiagnosisKinds(['unclear'], [])).not.toContain('balance_sheet')
  })

  it('unclear with Bestand accounts still maps to balance_sheet', () => {
    const skills = skillsFromDiagnosisKinds(['unclear'], ['280', '240'])
    expect(skills).toContain('balance_sheet')
    expect(skills).not.toContain('revenue')
  })

  it('unclear with unknown account numbers returns no invented skills', () => {
    const skills = skillsFromDiagnosisKinds(['unclear'], ['999'])
    expect(skills).toEqual([])
    expect(skills).not.toContain('balance_sheet')
    expect(skills).not.toContain('expense')
    expect(skills).not.toContain('revenue')
    expect(skills).not.toContain('vat_input')
    expect(skills).not.toContain('vat_output')
  })
})

describe('skillsForTemplateCase', () => {
  it('adds mit skills only for mit cases on rent_bank', () => {
    expect(skillsForTemplateCase('rent_bank', 'ohne')).toEqual(
      expect.arrayContaining(['expense', 'sides']),
    )
    expect(skillsForTemplateCase('rent_bank', 'ohne')).not.toContain('vat_input')
    expect(skillsForTemplateCase('rent_bank', 'mit')).toEqual(
      expect.arrayContaining(['expense', 'sides', 'vat_input', 'amounts', 'structure']),
    )
  })

  it('only references templates that exist in the generator', () => {
    for (const profile of TEMPLATE_SKILL_PROFILES) {
      expect(getTemplate(profile.id)).toBeDefined()
    }
  })
})

describe('recommendNextTasks', () => {
  it('after missing Vorsteuer, prefers mit expense templates with explainable reason', () => {
    const expected: BookingLine[] = [
      line('670', 'soll', net),
      line('260', 'soll', tax19),
      line('280', 'haben', gross19),
    ]
    const actual: BookingLine[] = [
      line('670', 'soll', net),
      line('280', 'haben', net),
    ]
    const diagnosis = diagnoseBookingLines({
      actual,
      expected,
      context: {
        netCents: net,
        vatRate: 19,
        amountKind: 'netto',
        relevantAccounts: ['670', '260', '280'],
      },
    })
    expect(diagnosis.fullyCorrect).toBe(false)

    const session = recordAttempt(
      emptySession(),
      buildAttempt({
        templateId: 'rent_bank',
        vatCase: 'mit',
        correct: false,
        diagnosisKinds: diagnosis.findings.map((item) => item.kind),
        relevantAccounts: ['670', '260', '280'],
      }),
    )

    const result = recommendNextTasks({
      session,
      lastDiagnosis: diagnosis,
      lastTemplateId: 'rent_bank',
      lastVatCase: 'mit',
      limit: 3,
    })

    expect(result.summary.wrong).toBe(1)
    expect(result.summary.topWeaknesses.length).toBeGreaterThan(0)
    expect(result.summary.topWeaknesses).toContain('vat_input')
    expect(result.recommendations.length).toBeGreaterThan(0)

    const top = result.recommendations[0]!
    expect(top.preferredVatCase).toBe('mit')
    expect(top.focusSkills).toContain('vat_input')
    expect(top.reason.length).toBeGreaterThan(10)
    expect(top.reason.toLowerCase()).toMatch(/ust|vorsteuer|betrag|zeile|fehler/)
    // Prefer a different expense+mit template when available.
    expect(top.templateId).not.toBe('rent_bank')
    expect(getTemplate(top.templateId)?.vatCases).toContain('mit')
  })

  it('after side_swap on balance sheet, recommends sides/balance practice', () => {
    const expected: BookingLine[] = [
      line('280', 'soll', net),
      line('240', 'haben', net),
    ]
    const actual: BookingLine[] = [
      line('280', 'haben', net),
      line('240', 'soll', net),
    ]
    const diagnosis = diagnoseBookingLines({
      actual,
      expected,
      context: {
        netCents: net,
        vatRate: 0,
        amountKind: 'aufgabenbetrag',
        relevantAccounts: ['280', '240'],
      },
    })

    const session = recordAttempt(
      emptySession(),
      buildAttempt({
        templateId: 'bank_receivable',
        vatCase: 'ohne',
        correct: false,
        diagnosisKinds: diagnosis.findings.map((item) => item.kind),
        relevantAccounts: ['280', '240'],
      }),
    )

    const result = recommendNextTasks({
      session,
      lastDiagnosis: diagnosis,
      lastTemplateId: 'bank_receivable',
      lastVatCase: 'ohne',
    })

    expect(result.summary.topWeaknesses).toContain('sides')
    const top = result.recommendations[0]!
    expect(top.focusSkills).toContain('sides')
    expect(top.preferredVatCase).toBe('ohne')
    expect(SKILL_LABELS.sides).toMatch(/Soll/)
  })

  it('after correct solve with prior VAT weakness, still surfaces USt practice', () => {
    let session = emptySession()
    session = recordAttempt(
      session,
      buildAttempt({
        templateId: 'goods_purchase',
        vatCase: 'mit',
        correct: false,
        diagnosisKinds: ['missing_vat', 'wrong_amount'],
        relevantAccounts: ['608', '260', '44'],
      }),
    )
    session = recordAttempt(
      session,
      buildAttempt({
        templateId: 'bank_receivable',
        vatCase: 'ohne',
        correct: true,
      }),
    )

    const result = recommendNextTasks({
      session,
      lastTemplateId: 'bank_receivable',
      lastVatCase: 'ohne',
    })

    expect(result.summary.correct).toBe(1)
    expect(result.summary.wrong).toBe(1)
    expect(result.recommendations.some((item) => item.preferredVatCase === 'mit')).toBe(
      true,
    )
  })

  it('recommendationToGeneratorOptions only returns supported template/vat pairs', () => {
    const result = recommendNextTasks({
      session: emptySession(),
      limit: 5,
    })
    for (const item of result.recommendations) {
      const options = recommendationToGeneratorOptions(item)
      expect(options).not.toBeNull()
      const template = getTemplate(options!.templateId)
      expect(template).toBeDefined()
      expect(template!.vatCases).toContain(options!.vatCase)
    }
  })

  it('empty session still returns template-backed recommendations', () => {
    const result = recommendNextTasks({ session: emptySession(), limit: 3 })
    expect(result.recommendations.length).toBe(3)
    expect(result.summary.attempts).toBe(0)
    for (const item of result.recommendations) {
      expect(getTemplate(item.templateId)).toBeDefined()
      expect(item.reason.length).toBeGreaterThan(0)
    }
  })
})

describe('ohneVatOmittedReason', () => {
  it('labels goods_sale/ohne as Erlösbuchung, not Bestand or Aufwand', () => {
    const reason = ohneVatOmittedReason(skillsForTemplateCase('goods_sale', 'ohne'))
    expect(reason).toContain('Erlösbuchung')
    expect(reason).toContain('Umsatzsteuerbuchung nicht berücksichtigt')
    expect(reason).not.toMatch(/Bestands-|Aufwand/)
    expect(reason.toLowerCase()).not.toMatch(/befreit|steuerfrei|ohne ust/)
  })

  it('labels products_sale/ohne as Erlösbuchung, not Bestand or Aufwand', () => {
    const reason = ohneVatOmittedReason(
      skillsForTemplateCase('products_sale', 'ohne'),
    )
    expect(reason).toContain('Erlösbuchung')
    expect(reason).toContain('Umsatzsteuerbuchung nicht berücksichtigt')
    expect(reason).not.toMatch(/Bestands-|Aufwand/)
    expect(reason.toLowerCase()).not.toMatch(/befreit|steuerfrei|ohne ust/)
  })

  it('labels an expense template with ohne as Aufwandsbuchung', () => {
    const reason = ohneVatOmittedReason(skillsForTemplateCase('rent_bank', 'ohne'))
    expect(reason).toContain('Aufwandsbuchung')
    expect(reason).toContain('Umsatzsteuerbuchung nicht berücksichtigt')
    expect(reason).not.toContain('Erlösbuchung')
    expect(reason.toLowerCase()).not.toMatch(/befreit|steuerfrei|ohne ust/)
  })

  it('labels a balance-sheet template with ohne as Bestandsbuchung', () => {
    const reason = ohneVatOmittedReason(
      skillsForTemplateCase('bank_receivable', 'ohne'),
    )
    expect(reason).toContain('Bestandsbuchung')
    expect(reason).toContain('Umsatzsteuerbuchung nicht berücksichtigt')
    expect(reason).not.toMatch(/Aufwand|Erlös/)
  })

  it('never labels sale ohne recommendations as Bestands- oder Aufwandbuchung', () => {
    const session = recordAttempt(
      emptySession(),
      buildAttempt({
        templateId: 'goods_sale',
        vatCase: 'ohne',
        correct: false,
        diagnosisKinds: ['wrong_account'],
        relevantAccounts: ['240', '501'],
      }),
    )
    const result = recommendNextTasks({
      session,
      lastTemplateId: 'goods_sale',
      lastVatCase: 'ohne',
      limit: 20,
    })
    const saleOhne = result.recommendations.filter(
      (item) =>
        (item.templateId === 'goods_sale' || item.templateId === 'products_sale') &&
        item.preferredVatCase === 'ohne',
    )
    expect(saleOhne.length).toBeGreaterThan(0)
    for (const item of saleOhne) {
      expect(item.reason).not.toContain('Bestands- oder Aufwandbuchung')
      expect(item.reason.toLowerCase()).not.toMatch(/befreit|steuerfrei/)
    }
  })
})

describe('mit VAT reason copy', () => {
  it('uses Vorsteuerbuchung for purchase/expense mit templates', () => {
    expect(mitVatBookingNoun(skillsForTemplateCase('rent_bank', 'mit'))).toBe(
      'Vorsteuerbuchung',
    )
    expect(mitVatBookingNoun(skillsForTemplateCase('goods_purchase', 'mit'))).toBe(
      'Vorsteuerbuchung',
    )
  })

  it('uses Umsatzsteuerbuchung for sales/revenue mit templates', () => {
    expect(mitVatBookingNoun(skillsForTemplateCase('goods_sale', 'mit'))).toBe(
      'Umsatzsteuerbuchung',
    )
    expect(mitVatBookingNoun(skillsForTemplateCase('products_sale', 'mit'))).toBe(
      'Umsatzsteuerbuchung',
    )
  })

  it('sameFamily purchase mit reasons say Vorsteuerbuchung', () => {
    const session = recordAttempt(
      emptySession(),
      buildAttempt({
        templateId: 'rent_bank',
        vatCase: 'mit',
        correct: false,
        diagnosisKinds: ['missing_vat'],
        relevantAccounts: ['670', '260', '280'],
      }),
    )
    const result = recommendNextTasks({
      session,
      lastTemplateId: 'rent_bank',
      lastVatCase: 'mit',
      limit: 20,
    })
    const purchaseMit = result.recommendations.filter(
      (item) =>
        item.preferredVatCase === 'mit' &&
        ['goods_purchase', 'repair_credit', 'energy_bank'].includes(item.templateId),
    )
    expect(purchaseMit.length).toBeGreaterThan(0)
    for (const item of purchaseMit) {
      expect(item.reason).toContain('Vorsteuerbuchung')
      expect(item.reason).not.toContain('Umsatzsteuerbuchung')
    }
    expect(purchaseMit.some((item) => item.reason.includes('Ähnliche Buchung'))).toBe(
      true,
    )
  })

  it('sameFamily sales mit reasons say Umsatzsteuerbuchung', () => {
    const session = recordAttempt(
      emptySession(),
      buildAttempt({
        templateId: 'goods_sale',
        vatCase: 'mit',
        correct: false,
        diagnosisKinds: ['missing_vat'],
        relevantAccounts: ['240', '501', '480'],
      }),
    )
    const result = recommendNextTasks({
      session,
      lastTemplateId: 'goods_sale',
      lastVatCase: 'mit',
      limit: 20,
    })
    const saleMit = result.recommendations.filter(
      (item) =>
        item.preferredVatCase === 'mit' &&
        (item.templateId === 'goods_sale' || item.templateId === 'products_sale'),
    )
    expect(saleMit.length).toBeGreaterThan(0)
    for (const item of saleMit) {
      expect(item.reason).toContain('Umsatzsteuerbuchung')
      expect(item.reason).not.toContain('Vorsteuerbuchung')
    }
    expect(saleMit.some((item) => item.reason.includes('Ähnliche Buchung'))).toBe(true)
  })
})
