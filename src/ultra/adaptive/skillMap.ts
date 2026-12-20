import { chartOfAccounts } from '../../data/chart-of-accounts'
import type { DiagnosisKind } from '../diagnosis'
import type { GeneratorTemplateId, GeneratorVatCase } from '../generator'
import { getTemplate } from '../generator'
import type { AdaptiveSkill } from './types'

/** Human-readable skill labels (German, for explainable UI). */
export const SKILL_LABELS: Record<AdaptiveSkill, string> = {
  sides: 'Soll und Haben',
  balance_sheet: 'Bestandskonten (Aktiv/Passiv)',
  expense: 'Aufwandskonten',
  revenue: 'Erlöskonten',
  vat_input: 'Vorsteuer (Konto 260)',
  vat_output: 'Umsatzsteuer (Konto 480)',
  amounts: 'Beträge und Netto/Brutto',
  structure: 'Zeilenstruktur der Buchung',
}

/**
 * Template skill profiles — only accounts that already exist on the templates.
 * `mit` adds USt / structure / amount skills when that case is supported.
 */
export interface TemplateSkillProfile {
  id: GeneratorTemplateId
  baseSkills: readonly AdaptiveSkill[]
  /** Extra skills when practicing the mit-USt case. */
  mitSkills: readonly AdaptiveSkill[]
  /** Display label for recommendations. */
  label: string
}

export const TEMPLATE_SKILL_PROFILES: readonly TemplateSkillProfile[] = [
  {
    id: 'bank_receivable',
    baseSkills: ['balance_sheet', 'sides'],
    mitSkills: [],
    label: 'Bank an Forderungen',
  },
  {
    id: 'liability_swap',
    baseSkills: ['balance_sheet', 'sides'],
    mitSkills: [],
    label: 'Passivtausch Verbindlichkeiten',
  },
  {
    id: 'machine_credit',
    baseSkills: ['balance_sheet', 'sides'],
    mitSkills: [],
    label: 'Maschine auf Ziel',
  },
  {
    id: 'loan_repay',
    baseSkills: ['balance_sheet', 'sides'],
    mitSkills: [],
    label: 'Darlehenstilgung per Bank',
  },
  {
    id: 'private_deposit',
    baseSkills: ['balance_sheet', 'sides'],
    mitSkills: [],
    label: 'Privateinlage auf die Bank',
  },
  {
    id: 'office_cash',
    baseSkills: ['expense', 'sides'],
    mitSkills: [],
    label: 'Bürobedarf bar',
  },
  {
    id: 'rent_bank',
    baseSkills: ['expense', 'sides'],
    mitSkills: ['vat_input', 'amounts', 'structure'],
    label: 'Büromiete per Bank',
  },
  {
    id: 'repair_credit',
    baseSkills: ['expense', 'sides'],
    mitSkills: ['vat_input', 'amounts', 'structure'],
    label: 'Reparatur auf Rechnung',
  },
  {
    id: 'goods_purchase',
    baseSkills: ['expense', 'sides'],
    mitSkills: ['vat_input', 'amounts', 'structure'],
    label: 'Wareneinkauf',
  },
  {
    id: 'energy_bank',
    baseSkills: ['expense', 'sides'],
    mitSkills: ['vat_input', 'amounts', 'structure'],
    label: 'Energieaufwand per Bank',
  },
  {
    id: 'goods_sale',
    baseSkills: ['revenue', 'sides'],
    mitSkills: ['vat_output', 'amounts', 'structure'],
    label: 'Verkauf Handelswaren',
  },
  {
    id: 'products_sale',
    baseSkills: ['revenue', 'sides'],
    mitSkills: ['vat_output', 'amounts', 'structure'],
    label: 'Verkauf Erzeugnisse',
  },
]

export function getTemplateProfile(
  id: GeneratorTemplateId,
): TemplateSkillProfile | undefined {
  return TEMPLATE_SKILL_PROFILES.find((item) => item.id === id)
}

/** Skills trained by a concrete template + USt case. */
export function skillsForTemplateCase(
  templateId: GeneratorTemplateId,
  vatCase: GeneratorVatCase,
): AdaptiveSkill[] {
  const profile = getTemplateProfile(templateId)
  if (!profile) return []
  const skills = new Set<AdaptiveSkill>(profile.baseSkills)
  if (vatCase === 'mit') {
    for (const skill of profile.mitSkills) skills.add(skill)
  }
  return [...skills]
}

/**
 * Map diagnosis kinds to skills.
 * Account numbers are only used when present on the expected key / relevantAccounts
 * (never invented).
 */
export function skillsFromDiagnosisKinds(
  kinds: readonly DiagnosisKind[],
  relevantAccounts: readonly string[] = [],
): AdaptiveSkill[] {
  const skills = new Set<AdaptiveSkill>()
  const accounts = new Set(relevantAccounts)
  const hasVorsteuer = accounts.has('260')
  const hasUmsatzsteuer = accounts.has('480')

  for (const kind of kinds) {
    switch (kind) {
      case 'match':
        break
      case 'side_swap':
        skills.add('sides')
        break
      case 'wrong_account':
        if (hasVorsteuer) skills.add('vat_input')
        if (hasUmsatzsteuer) skills.add('vat_output')
        if (hasExpenseSignal(accounts)) skills.add('expense')
        else if (hasRevenueSignal(accounts)) skills.add('revenue')
        else skills.add('balance_sheet')
        break
      case 'wrong_amount':
        skills.add('amounts')
        break
      case 'net_gross_mixup':
        skills.add('amounts')
        if (hasVorsteuer) skills.add('vat_input')
        if (hasUmsatzsteuer) skills.add('vat_output')
        break
      case 'missing_vat':
      case 'wrong_vat_rate':
        if (hasUmsatzsteuer && !hasVorsteuer) skills.add('vat_output')
        else if (hasVorsteuer && !hasUmsatzsteuer) skills.add('vat_input')
        else {
          // Prefer input when both/neither unknown — expense cases are more common.
          if (hasUmsatzsteuer) skills.add('vat_output')
          if (hasVorsteuer) skills.add('vat_input')
          if (!hasVorsteuer && !hasUmsatzsteuer) skills.add('vat_input')
        }
        skills.add('amounts')
        skills.add('structure')
        break
      case 'missing_line':
      case 'extra_line':
        skills.add('structure')
        break
      case 'unclear':
        // Soft signal: keep practicing the current family, not a guessed account.
        // Unknown / unclassified account numbers → add no concrete skill.
        if (hasVorsteuer) skills.add('vat_input')
        if (hasUmsatzsteuer) skills.add('vat_output')
        if (hasExpenseSignal(accounts)) skills.add('expense')
        else if (hasRevenueSignal(accounts)) skills.add('revenue')
        else if (hasBalanceSheetSignal(accounts)) skills.add('balance_sheet')
        break
    }
  }

  return [...skills]
}

/** Expense / Vorsteuer accounts that appear on generator templates. */
const EXPENSE_ACCOUNTS = new Set(['605', '608', '613', '670', '680', '260'])
/**
 * Revenue / Umsatzsteuer accounts that appear on generator templates.
 * 240 is Forderungen (Bestand), not an Erlöskonto — see bank_receivable 280/240.
 */
const REVENUE_ACCOUNTS = new Set(['500', '501', '480'])
/**
 * Explicit Aktiv/Passiv Bestandskonten from the Schulkontenrahmen.
 * Steuerkonten 260/480 stay on the VAT paths above — never inferred from unknown numbers.
 */
const BALANCE_SHEET_ACCOUNTS = new Set(
  chartOfAccounts
    .filter(
      (account) =>
        (account.type === 'aktiv' || account.type === 'passiv') &&
        account.group !== 'Steuerkonten',
    )
    .map((account) => account.number),
)

function hasExpenseSignal(accounts: ReadonlySet<string>): boolean {
  for (const account of accounts) {
    if (EXPENSE_ACCOUNTS.has(account)) return true
  }
  return false
}

function hasRevenueSignal(accounts: ReadonlySet<string>): boolean {
  for (const account of accounts) {
    if (REVENUE_ACCOUNTS.has(account)) return true
  }
  return false
}

function hasBalanceSheetSignal(accounts: ReadonlySet<string>): boolean {
  for (const account of accounts) {
    if (BALANCE_SHEET_ACCOUNTS.has(account)) return true
  }
  return false
}

/**
 * Ensure a vatCase is supported by the template; otherwise fall back to a
 * declared case (ohne preferred when both exist and mit was requested wrongly).
 */
export function resolveSupportedVatCase(
  templateId: GeneratorTemplateId,
  preferred: GeneratorVatCase,
): GeneratorVatCase | null {
  const template = getTemplate(templateId)
  if (!template) return null
  if (template.vatCases.includes(preferred)) return preferred
  return template.vatCases[0] ?? null
}
