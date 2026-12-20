import type { BookingLine } from '../../accounting/booking'
import { calculateTaxCents } from '../../accounting/vat'
import {
  VAT_BOOKING_OMITTED_NOTE,
  type GeneratorEventKind,
  type GeneratorTemplateId,
  type GeneratorVatCase,
} from './types'

/**
 * Template-based Ultra generator.
 * Every account number must exist in Schulkontenrahmen (`chartOfAccounts`).
 * Patterns follow key-ready catalog structures (lt-* / ex-*) — no invented accounts.
 *
 * Account mappings (Schulkontenrahmen + key-ready):
 * - bank_receivable: 280/240 — ex-g-01
 * - liability_swap: 44/42 — ex-g-02
 * - machine_credit: 071/44 — ex-g-03
 * - loan_repay: 42/280 — ex-g-04
 * - private_deposit: 280/3001 — catalog Privateinlage
 * - office_cash: 680/282 — ex-g-08 / lt-03; ohne-Variante only
 * - rent_bank: 670/280 (+260 mit) — ex-g-07 / ex-u-13 / lt-02
 * - repair_credit: 613/44 (+260 mit) — ex-g-09 / lt-12
 * - goods_purchase: 608/44 (+260 mit) — ex-u-08 / ex-w-18 / lt-04 (Verbrauch, not 221)
 * - energy_bank: 605/280 (+260 mit) — ex-u-11 / lt-10
 * - goods_sale: 240/501 (+480 mit) — ex-u-07 / lt-06
 * - products_sale: 240/500 (+480 mit) — ex-u-06 / Fibu-6
 *
 * Not generated (unclear or out of Phase-1 template scope): 7 % (no PDF example),
 * bestandsorientiert 221, Skonto/Preisnachlass, Zahllast, 483, 2008.
 */

export interface TemplateBuildInput {
  netCents: number
  vatCase: GeneratorVatCase
}

export interface TemplateBuildOutput {
  title: string
  prompt: string
  amountKind: 'netto' | 'brutto' | 'aufgabenbetrag'
  vatRate: 0 | 19
  relevantAccounts: string[]
  expectedLines: BookingLine[]
  sourceNote: string
}

export interface ExerciseTemplate {
  id: GeneratorTemplateId
  eventKind: GeneratorEventKind
  /** Which USt cases this template may emit — always explicit. */
  vatCases: readonly GeneratorVatCase[]
  /** Allowed net amounts in cents (whole euros preferred). */
  netChoicesCents: readonly number[]
  build: (input: TemplateBuildInput) => TemplateBuildOutput
}

function line(
  accountNumber: string,
  side: 'soll' | 'haben',
  amountCents: number,
): BookingLine {
  return { accountNumber, side, amountCents }
}

function formatEuro(cents: number): string {
  return (cents / 100).toLocaleString('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function omitVatNote(prompt: string): string {
  return `${prompt} ${VAT_BOOKING_OMITTED_NOTE}`
}

/** Expense with optional Vorsteuer 260; payment via Bank or Lieferant. */
function expenseWithOptionalVat(options: {
  title: string
  titleMit: string
  expenseAccount: string
  expenseLabel: string
  payAccount: string
  payLabel: string
  paySide: 'haben'
  netCents: number
  vatCase: GeneratorVatCase
  sourceNote: string
}): TemplateBuildOutput {
  const { netCents, vatCase } = options
  if (vatCase === 'ohne') {
    return {
      title: options.title,
      prompt: omitVatNote(
        `${options.expenseLabel} ${formatEuro(netCents)} € über ${options.payLabel}.`,
      ),
      amountKind: 'aufgabenbetrag',
      vatRate: 0,
      relevantAccounts: [options.expenseAccount, options.payAccount],
      expectedLines: [
        line(options.expenseAccount, 'soll', netCents),
        line(options.payAccount, options.paySide, netCents),
      ],
      sourceNote: options.sourceNote,
    }
  }
  const tax = calculateTaxCents(netCents, 19)
  const gross = netCents + tax
  return {
    title: options.titleMit,
    prompt: `${options.expenseLabel} ${formatEuro(netCents)} € netto + 19 % USt (${formatEuro(tax)} €) über ${options.payLabel}. Brutto ${formatEuro(gross)} €. Buche Aufwand, Vorsteuer 260 und Gegenkonto.`,
    amountKind: 'netto',
    vatRate: 19,
    relevantAccounts: [options.expenseAccount, '260', options.payAccount],
    expectedLines: [
      line(options.expenseAccount, 'soll', netCents),
      line('260', 'soll', tax),
      line(options.payAccount, options.paySide, gross),
    ],
    sourceNote: options.sourceNote,
  }
}

/** Revenue with optional Umsatzsteuer 480; Forderungszugang. */
function saleWithOptionalVat(options: {
  title: string
  titleMit: string
  revenueAccount: string
  revenueLabel: string
  netCents: number
  vatCase: GeneratorVatCase
  sourceNote: string
}): TemplateBuildOutput {
  const { netCents, vatCase } = options
  if (vatCase === 'ohne') {
    return {
      title: options.title,
      prompt: omitVatNote(
        `Ausgangsrechnung ${formatEuro(netCents)} € ${options.revenueLabel} auf Ziel.`,
      ),
      amountKind: 'aufgabenbetrag',
      vatRate: 0,
      relevantAccounts: ['240', options.revenueAccount],
      expectedLines: [
        line('240', 'soll', netCents),
        line(options.revenueAccount, 'haben', netCents),
      ],
      sourceNote: options.sourceNote,
    }
  }
  const tax = calculateTaxCents(netCents, 19)
  const gross = netCents + tax
  return {
    title: options.titleMit,
    prompt: `Ausgangsrechnung brutto ${formatEuro(gross)} €: ${options.revenueLabel} ${formatEuro(netCents)} € netto + 19 % USt ${formatEuro(tax)} € auf Ziel. Buche Forderung 240, Erlös und Umsatzsteuer 480.`,
    amountKind: 'brutto',
    vatRate: 19,
    relevantAccounts: ['240', options.revenueAccount, '480'],
    expectedLines: [
      line('240', 'soll', gross),
      line(options.revenueAccount, 'haben', netCents),
      line('480', 'haben', tax),
    ],
    sourceNote: options.sourceNote,
  }
}

const NET_SMALL = [8000, 12000, 15000, 25000, 35000, 80000, 120000] as const
const NET_MEDIUM = [50000, 75000, 100000, 150000, 200000, 350000, 500000] as const
const NET_LARGE = [1000000, 1500000, 2000000, 5000000, 7500000] as const

export const GENERATOR_TEMPLATES: readonly ExerciseTemplate[] = [
  {
    id: 'bank_receivable',
    eventKind: 'transfer',
    vatCases: ['ohne'],
    netChoicesCents: NET_MEDIUM,
    build: ({ netCents }) => ({
      title: 'Aktivtausch: Bank an Forderungen',
      prompt: omitVatNote(
        `Kunde zahlt ${formatEuro(netCents)} € auf die Bank zur Begleichung einer Forderung.`,
      ),
      amountKind: 'aufgabenbetrag',
      vatRate: 0,
      relevantAccounts: ['280', '240'],
      expectedLines: [line('280', 'soll', netCents), line('240', 'haben', netCents)],
      sourceNote: 'Vorlesung Teil 1: Bank an Forderungen. Plan 280/240. key-ready ex-g-01.',
    }),
  },
  {
    id: 'liability_swap',
    eventKind: 'transfer',
    vatCases: ['ohne'],
    netChoicesCents: NET_LARGE,
    build: ({ netCents }) => ({
      title: 'Passivtausch: Lieferanten- in Bankverbindlichkeit',
      prompt: omitVatNote(
        `Eine Lieferantenverbindlichkeit von ${formatEuro(netCents)} € wird in eine Verbindlichkeit gegenüber Kreditinstituten umgeschuldet.`,
      ),
      amountKind: 'aufgabenbetrag',
      vatRate: 0,
      relevantAccounts: ['44', '42'],
      expectedLines: [line('44', 'soll', netCents), line('42', 'haben', netCents)],
      sourceNote: 'Vorlesung Teil 1: Passivtausch. Plan 44/42. key-ready ex-g-02.',
    }),
  },
  {
    id: 'machine_credit',
    eventKind: 'purchase',
    vatCases: ['ohne'],
    netChoicesCents: NET_LARGE,
    build: ({ netCents }) => ({
      title: 'Aktiv-Passiv-Mehrung: Maschine auf Ziel',
      prompt: omitVatNote(`Kauf einer Maschine ${formatEuro(netCents)} € auf Ziel.`),
      amountKind: 'aufgabenbetrag',
      vatRate: 0,
      relevantAccounts: ['071', '44'],
      expectedLines: [line('071', 'soll', netCents), line('44', 'haben', netCents)],
      sourceNote: 'Vorlesung Teil 1: Maschinen an Verbindlichkeiten. Plan 071/44. key-ready ex-g-03.',
    }),
  },
  {
    id: 'loan_repay',
    eventKind: 'transfer',
    vatCases: ['ohne'],
    netChoicesCents: NET_MEDIUM,
    build: ({ netCents }) => ({
      title: 'Aktiv-Passiv-Minderung: Tilgung Darlehen',
      prompt: omitVatNote(
        `Tilgung einer Verbindlichkeit gegenüber Kreditinstituten ${formatEuro(netCents)} € per Bank.`,
      ),
      amountKind: 'aufgabenbetrag',
      vatRate: 0,
      relevantAccounts: ['42', '280'],
      expectedLines: [line('42', 'soll', netCents), line('280', 'haben', netCents)],
      sourceNote: 'Vorlesung Teil 1: Tilgung. Plan 42/280. key-ready ex-g-04.',
    }),
  },
  {
    id: 'private_deposit',
    eventKind: 'transfer',
    vatCases: ['ohne'],
    netChoicesCents: NET_MEDIUM,
    build: ({ netCents }) => ({
      title: 'Geldeinlage des Inhabers',
      prompt: omitVatNote(
        `Geldeinlage des Inhabers: ${formatEuro(netCents)} € auf die Bank.`,
      ),
      amountKind: 'aufgabenbetrag',
      vatRate: 0,
      relevantAccounts: ['280', '3001'],
      expectedLines: [line('280', 'soll', netCents), line('3001', 'haben', netCents)],
      sourceNote: 'Fibu Teil 2: Bank an Privat. Plan 280/3001.',
    }),
  },
  {
    id: 'office_cash',
    eventKind: 'purchase',
    vatCases: ['ohne'],
    netChoicesCents: [5000, 8000, 12000, 20000, 45000],
    build: ({ netCents }) => ({
      title: 'Barkauf Bürobedarf',
      prompt: omitVatNote(
        `Barzahlung Bürobedarf ${formatEuro(netCents)} € aus der Kasse.`,
      ),
      amountKind: 'aufgabenbetrag',
      vatRate: 0,
      relevantAccounts: ['680', '282'],
      expectedLines: [line('680', 'soll', netCents), line('282', 'haben', netCents)],
      sourceNote: 'lt-03 / ex-g-08. Plan 680/282.',
    }),
  },
  {
    id: 'rent_bank',
    eventKind: 'purchase',
    vatCases: ['ohne', 'mit'],
    netChoicesCents: NET_SMALL,
    build: ({ netCents, vatCase }) =>
      expenseWithOptionalVat({
        title: 'Büromiete per Bank',
        titleMit: 'Büromiete per Bank mit 19 % USt',
        expenseAccount: '670',
        expenseLabel: 'Nordlicht zahlt Büromiete',
        payAccount: '280',
        payLabel: 'Bank',
        paySide: 'haben',
        netCents,
        vatCase,
        sourceNote: 'lt-02 / ex-g-07 / ex-u-13. Plan 670/280 (+260 bei USt-Buchung).',
      }),
  },
  {
    id: 'repair_credit',
    eventKind: 'purchase',
    vatCases: ['ohne', 'mit'],
    netChoicesCents: NET_SMALL,
    build: ({ netCents, vatCase }) =>
      expenseWithOptionalVat({
        title: 'Reparatur auf Rechnung',
        titleMit: 'Reparatur auf Rechnung mit 19 % USt',
        expenseAccount: '613',
        expenseLabel: 'Reparatur',
        payAccount: '44',
        payLabel: 'Lieferantenverbindlichkeit',
        paySide: 'haben',
        netCents,
        vatCase,
        sourceNote: 'lt-12 / ex-g-09. Plan 613/44 (+260 bei USt-Buchung).',
      }),
  },
  {
    id: 'goods_purchase',
    eventKind: 'purchase',
    vatCases: ['ohne', 'mit'],
    netChoicesCents: NET_MEDIUM,
    build: ({ netCents, vatCase }) =>
      expenseWithOptionalVat({
        title: 'Wareneinkauf',
        titleMit: 'Wareneinkauf mit 19 % Vorsteuer',
        expenseAccount: '608',
        expenseLabel: 'Wareneinkauf (Aufwand Handelswaren)',
        payAccount: '44',
        payLabel: 'Rechnung',
        paySide: 'haben',
        netCents,
        vatCase,
        sourceNote:
          'lt-04 / ex-u-08 / ex-w-18. Verbrauchsorientiert 608/44 (+260). Nicht 221 Bestand.',
      }),
  },
  {
    id: 'energy_bank',
    eventKind: 'purchase',
    vatCases: ['ohne', 'mit'],
    netChoicesCents: NET_SMALL,
    build: ({ netCents, vatCase }) =>
      expenseWithOptionalVat({
        title: 'Energieaufwand',
        titleMit: 'Energieaufwand mit 19 % USt',
        expenseAccount: '605',
        expenseLabel: 'Sofortzahlung Energie und Treibstoffe',
        payAccount: '280',
        payLabel: 'Bank',
        paySide: 'haben',
        netCents,
        vatCase,
        sourceNote: 'lt-10 / ex-u-11. Plan 605/280 (+260 bei USt-Buchung).',
      }),
  },
  {
    id: 'goods_sale',
    eventKind: 'sale',
    vatCases: ['ohne', 'mit'],
    netChoicesCents: NET_MEDIUM,
    build: ({ netCents, vatCase }) =>
      saleWithOptionalVat({
        title: 'Verkauf Handelswaren',
        titleMit: 'Verkauf Handelswaren mit 19 % USt',
        revenueAccount: '501',
        revenueLabel: 'Erlöse Handelswaren',
        netCents,
        vatCase,
        sourceNote: 'lt-06 / ex-u-07. Plan 240/501 (+480 bei USt-Buchung).',
      }),
  },
  {
    id: 'products_sale',
    eventKind: 'sale',
    vatCases: ['ohne', 'mit'],
    netChoicesCents: NET_MEDIUM,
    build: ({ netCents, vatCase }) =>
      saleWithOptionalVat({
        title: 'Verkauf Erzeugnisse',
        titleMit: 'Verkauf Erzeugnisse mit 19 % USt',
        revenueAccount: '500',
        revenueLabel: 'Umsatzerlöse Erzeugnisse',
        netCents,
        vatCase,
        sourceNote: 'Fibu-6 / ex-u-06. Plan 240/500 (+480 bei USt-Buchung).',
      }),
  },
]

export function getTemplate(id: GeneratorTemplateId): ExerciseTemplate | undefined {
  return GENERATOR_TEMPLATES.find((item) => item.id === id)
}

export function templatesSupporting(vatCase: GeneratorVatCase): ExerciseTemplate[] {
  return GENERATOR_TEMPLATES.filter((item) => item.vatCases.includes(vatCase))
}
