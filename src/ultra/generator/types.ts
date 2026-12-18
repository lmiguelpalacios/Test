import type { BookingLine } from '../../accounting/booking'
import type { VatMode, AmountKind } from '../../learning/catalog/types'

/** Explicit USt case for generated exercises — never ambiguous. */
export type GeneratorVatCase = 'ohne' | 'mit'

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
  amountKind: AmountKind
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
