import type { BookingLine } from '../../accounting/booking'
import type { VatMode } from '../../learning/catalog/types'

/** Explicit USt case for generated exercises — never ambiguous. */
export type GeneratorVatCase = 'ohne' | 'mit'

/**
 * Business-event type for tax-account checks.
 * purchase/expense with USt → Vorsteuer 260; sale with USt → Umsatzsteuer 480.
 * transfer cases never emit a USt booking in this generator.
 */
export type GeneratorEventKind = 'purchase' | 'sale' | 'transfer'

/** Amount presentation for generated tasks — not the catalog `ohne USt` label. */
export type GeneratorAmountKind = 'netto' | 'brutto' | 'aufgabenbetrag'

/** Required wording when the task omits the USt booking. Not a tax-exemption claim. */
export const VAT_BOOKING_OMITTED_NOTE =
  'Die Umsatzsteuerbuchung wird in dieser Aufgabe nicht berücksichtigt.'

export const GENERATOR_VAT_LABELS: Record<GeneratorVatCase, string> = {
  ohne: 'Umsatzsteuerbuchung nicht berücksichtigt',
  mit: 'Mit Umsatzsteuerbuchung (19 %)',
}

export const GENERATOR_AMOUNT_LABELS: Record<GeneratorAmountKind, string> = {
  netto: 'netto',
  brutto: 'brutto',
  aufgabenbetrag: 'Aufgabenbetrag',
}

export type GeneratorTemplateId =
  | 'bank_receivable'
  | 'liability_swap'
  | 'machine_credit'
  | 'loan_repay'
  | 'rent_bank'
  | 'office_cash'
  | 'repair_credit'
  | 'goods_purchase'
  | 'goods_sale'
  | 'products_sale'
  | 'energy_bank'
  | 'private_deposit'

export interface GeneratorOptions {
  /** Prefer a specific USt case; omit to pick from the template’s supported cases. */
  vatCase?: GeneratorVatCase
  /** Prefer a specific template id. */
  templateId?: GeneratorTemplateId
  /** Deterministic RNG for tests (0..1). */
  random?: () => number
}

export interface GeneratedExercise {
  id: string
  templateId: GeneratorTemplateId
  title: string
  prompt: string
  vatMode: VatMode
  amountKind: GeneratorAmountKind
  eventKind: GeneratorEventKind
  /** Net base amount used for the case (before tax when mit). */
  netCents: number
  vatRate: 0 | 19
  relevantAccounts: string[]
  /** Phase-1 booking key — only after validateBookingLines succeeded. */
  expectedLines: BookingLine[]
  sourceNote: string
}

export interface GenerateResultOk {
  ok: true
  exercise: GeneratedExercise
}

export interface GenerateResultFail {
  ok: false
  reason: string
  issues: string[]
}

export type GenerateResult = GenerateResultOk | GenerateResultFail
