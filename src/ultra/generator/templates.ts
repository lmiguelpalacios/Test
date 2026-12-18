import type { BookingLine } from '../../accounting/booking'
import { calculateTaxCents } from '../../accounting/vat'
import type { GeneratorTemplateId, GeneratorVatCase } from './types'

/**
 * Template-based Ultra generator.
 * Every account number must exist in Schulkontenrahmen (`chartOfAccounts`).
 * Patterns follow key-ready catalog structures (lt-* / ex-*) — no invented accounts.
 */

export interface TemplateBuildInput {
  netCents: number
  vatCase: GeneratorVatCase
}

export interface TemplateBuildOutput {
  title: string
  prompt: string
  amountKind: 'netto' | 'brutto' | 'ohne USt'
  vatRate: 0 | 19
  relevantAccounts: string[]
  expectedLines: BookingLine[]
  sourceNote: string
}

export interface ExerciseTemplate {
  id: GeneratorTemplateId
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

/** Expense with optional Vorsteuer 260; payment via Bank or Lieferant. */
function expenseWithOptionalVat(options: {
  titleOhne: string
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
      title: options.titleOhne,
      prompt: `${options.expenseLabel} ${formatEuro(netCents)} € über ${options.payLabel}. Ohne USt — keine Vorsteuer (kein Konto 260).`,
      amountKind: 'ohne USt',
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
  titleOhne: string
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
      title: options.titleOhne,
      prompt: `Ausgangsrechnung ${formatEuro(netCents)} € ${options.revenueLabel} auf Ziel. Ohne USt — keine Umsatzsteuerbuchung (kein Konto 480).`,
      amountKind: 'ohne USt',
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
    vatCases: ['ohne'],
    netChoicesCents: NET_MEDIUM,
    build: ({ netCents }) => ({
      title: 'Aktivtausch: Bank an Forderungen',
      prompt: `Kunde zahlt ${formatEuro(netCents)} € auf die Bank zur Begleichung einer Forderung. Ohne USt.`,
      amountKind: 'ohne USt',
      vatRate: 0,
      relevantAccounts: ['280', '240'],
      expectedLines: [line('280', 'soll', netCents), line('240', 'haben', netCents)],
      sourceNote: 'Vorlesung Teil 1: Bank an Forderungen. Plan 280/240.',
    }),
  },
  {
    id: 'liability_swap',
    vatCases: ['ohne'],
    netChoicesCents: NET_LARGE,
    build: ({ netCents }) => ({
      title: 'Passivtausch: Lieferanten- in Bankverbindlichkeit',
      prompt: `Eine Lieferantenverbindlichkeit von ${formatEuro(netCents)} € wird in eine Verbindlichkeit gegenüber Kreditinstituten umgeschuldet. Ohne USt.`,
      amountKind: 'ohne USt',
      vatRate: 0,
      relevantAccounts: ['44', '42'],
      expectedLines: [line('44', 'soll', netCents), line('42', 'haben', netCents)],
      sourceNote: 'Vorlesung Teil 1: Passivtausch. Plan 44/42.',
    }),
  },
  {
    id: 'machine_credit',
    vatCases: ['ohne'],
    netChoicesCents: NET_LARGE,
    build: ({ netCents }) => ({
      title: 'Aktiv-Passiv-Mehrung: Maschine auf Ziel',
      prompt: `Kauf einer Maschine ${formatEuro(netCents)} € auf Ziel. Ohne USt in dieser Aufgabe.`,
      amountKind: 'ohne USt',
      vatRate: 0,
      relevantAccounts: ['071', '44'],
      expectedLines: [line('071', 'soll', netCents), line('44', 'haben', netCents)],
      sourceNote: 'Vorlesung Teil 1: Maschinen an Verbindlichkeiten. Plan 071/44.',
    }),
  },
  {
    id: 'loan_repay',
    vatCases: ['ohne'],
    netChoicesCents: NET_MEDIUM,
    build: ({ netCents }) => ({
      title: 'Aktiv-Passiv-Minderung: Tilgung Darlehen',
      prompt: `Tilgung einer Verbindlichkeit gegenüber Kreditinstituten ${formatEuro(netCents)} € per Bank. Ohne USt.`,
      amountKind: 'ohne USt',
      vatRate: 0,
      relevantAccounts: ['42', '280'],
      expectedLines: [line('42', 'soll', netCents), line('280', 'haben', netCents)],
      sourceNote: 'Vorlesung Teil 1: Tilgung. Plan 42/280.',
    }),
  },
  {
    id: 'private_deposit',
    vatCases: ['ohne'],
    netChoicesCents: NET_MEDIUM,
    build: ({ netCents }) => ({
      title: 'Geldeinlage des Inhabers',
      prompt: `Geldeinlage des Inhabers: ${formatEuro(netCents)} € auf die Bank. Ohne USt.`,
      amountKind: 'ohne USt',
      vatRate: 0,
      relevantAccounts: ['280', '3001'],
      expectedLines: [line('280', 'soll', netCents), line('3001', 'haben', netCents)],
      sourceNote: 'Fibu Teil 2: Bank an Privat. Plan 280/3001.',
    }),
  },
  {
    id: 'office_cash',
    vatCases: ['ohne'],
    netChoicesCents: [5000, 8000, 12000, 20000, 45000],
    build: ({ netCents }) => ({
      title: 'Barkauf Bürobedarf ohne USt',
      prompt: `Barzahlung Bürobedarf ${formatEuro(netCents)} € aus der Kasse. Ohne USt — keine Vorsteuer.`,
      amountKind: 'ohne USt',
      vatRate: 0,
      relevantAccounts: ['680', '282'],
      expectedLines: [line('680', 'soll', netCents), line('282', 'haben', netCents)],
      sourceNote: 'lt-03 Struktur ohne Steuer. Plan 680/282.',
    }),
  },
  {
    id: 'rent_bank',
    vatCases: ['ohne', 'mit'],
    netChoicesCents: NET_SMALL,
    build: ({ netCents, vatCase }) =>
      expenseWithOptionalVat({
        titleOhne: 'Büromiete per Bank ohne USt',
        titleMit: 'Büromiete per Bank mit 19 % USt',
        expenseAccount: '670',
        expenseLabel: 'Nordlicht zahlt Büromiete',
        payAccount: '280',
        payLabel: 'Bank',
        paySide: 'haben',
        netCents,
        vatCase,
        sourceNote: 'lt-02 / Schulkontenrahmen 670/280 (+260 bei USt).',
      }),
  },
  {
    id: 'repair_credit',
    vatCases: ['ohne', 'mit'],
    netChoicesCents: NET_SMALL,
    build: ({ netCents, vatCase }) =>
      expenseWithOptionalVat({
        titleOhne: 'Reparatur auf Rechnung ohne USt',
        titleMit: 'Reparatur auf Rechnung mit 19 % USt',
        expenseAccount: '613',
        expenseLabel: 'Reparatur',
        payAccount: '44',
        payLabel: 'Lieferantenverbindlichkeit',
        paySide: 'haben',
        netCents,
        vatCase,
        sourceNote: 'lt-12 Struktur. Plan 613/44 (+260 bei USt).',
      }),
  },
  {
    id: 'goods_purchase',
    vatCases: ['ohne', 'mit'],
    netChoicesCents: NET_MEDIUM,
    build: ({ netCents, vatCase }) =>
      expenseWithOptionalVat({
        titleOhne: 'Wareneinkauf ohne USt',
        titleMit: 'Wareneinkauf mit 19 % Vorsteuer',
        expenseAccount: '608',
        expenseLabel: 'Wareneinkauf (Aufwand Handelswaren)',
        payAccount: '44',
        payLabel: 'Rechnung',
        paySide: 'haben',
        netCents,
        vatCase,
        sourceNote: 'lt-04 / verbrauchsorientiert Handelswaren. Plan 608/44 (+260).',
      }),
  },
  {
    id: 'energy_bank',
    vatCases: ['ohne', 'mit'],
    netChoicesCents: NET_SMALL,
    build: ({ netCents, vatCase }) =>
      expenseWithOptionalVat({
        titleOhne: 'Energieaufwand ohne USt',
        titleMit: 'Energieaufwand mit 19 % USt',
        expenseAccount: '605',
        expenseLabel: 'Sofortzahlung Energie und Treibstoffe',
        payAccount: '280',
        payLabel: 'Bank',
        paySide: 'haben',
        netCents,
        vatCase,
        sourceNote: 'lt-10 / Schulkontenrahmen 605/260/280.',
      }),
  },
  {
    id: 'goods_sale',
    vatCases: ['ohne', 'mit'],
    netChoicesCents: NET_MEDIUM,
    build: ({ netCents, vatCase }) =>
      saleWithOptionalVat({
        titleOhne: 'Verkauf Handelswaren ohne USt',
        titleMit: 'Verkauf Handelswaren mit 19 % USt',
        revenueAccount: '501',
        revenueLabel: 'Erlöse Handelswaren',
        netCents,
        vatCase,
        sourceNote: 'lt-06 Struktur. Plan 240/501 (+480 bei USt).',
      }),
  },
  {
    id: 'products_sale',
    vatCases: ['ohne', 'mit'],
    netChoicesCents: NET_MEDIUM,
    build: ({ netCents, vatCase }) =>
      saleWithOptionalVat({
        titleOhne: 'Verkauf Erzeugnisse ohne USt',
        titleMit: 'Verkauf Erzeugnisse mit 19 % USt',
        revenueAccount: '500',
        revenueLabel: 'Umsatzerlöse Erzeugnisse',
        netCents,
        vatCase,
        sourceNote: 'Fibu-6 / Vorlesung Verkauf. Plan 240/500 (+480 bei USt).',
      }),
  },
]

export function getTemplate(id: GeneratorTemplateId): ExerciseTemplate | undefined {
  return GENERATOR_TEMPLATES.find((item) => item.id === id)
}

export function templatesSupporting(vatCase: GeneratorVatCase): ExerciseTemplate[] {
  return GENERATOR_TEMPLATES.filter((item) => item.vatCases.includes(vatCase))
}
