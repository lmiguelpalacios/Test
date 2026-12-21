import type { Account, AccountType } from '../types/accounting'
import { chartOfAccounts } from './chart-of-accounts'

export const ACCOUNT_TYPE_ORDER: AccountType[] = ['aktiv', 'passiv', 'aufwand', 'ertrag']

export const ACCOUNT_TYPE_GROUP_LABELS: Record<AccountType, string> = {
  aktiv: 'Aktivkonten',
  passiv: 'Passivkonten',
  aufwand: 'Aufwandskonten',
  ertrag: 'Ertragskonten',
}

export const ACCOUNT_TYPE_SHORT_LABELS: Record<AccountType, string> = {
  aktiv: 'Aktivkonto',
  passiv: 'Passivkonto',
  aufwand: 'Aufwandskonto',
  ertrag: 'Ertragskonto',
}

export const ACCOUNT_CLASS_FILTERS = [
  { id: 'alle', label: 'Alle' },
  { id: 'aktiv', label: 'Aktiva' },
  { id: 'passiv', label: 'Passiva' },
  { id: 'aufwand', label: 'Aufwand' },
  { id: 'ertrag', label: 'Ertrag' },
] as const

export type AccountClassFilter = (typeof ACCOUNT_CLASS_FILTERS)[number]['id']

/** Technische Abschlusskonten des Schulkontenrahmens (Klasse 8). */
export const CLOSING_ACCOUNT_NUMBERS = ['80', '800', '801', '802'] as const

const CLOSING_ACCOUNT_SET = new Set<string>(CLOSING_ACCOUNT_NUMBERS)

export const KONTEN_CLASS_FILTERS = [
  { id: 'alle', label: 'Alle' },
  { id: 'aktiv', label: 'Aktivkonten' },
  { id: 'passiv', label: 'Passivkonten' },
  { id: 'aufwand', label: 'Aufwandskonten' },
  { id: 'ertrag', label: 'Ertragskonten' },
  { id: 'abschluss', label: 'Abschlusskonten' },
] as const

export type KontenClassFilter = (typeof KONTEN_CLASS_FILTERS)[number]['id']

export function isClosingAccount(accountNumber: string): boolean {
  return CLOSING_ACCOUNT_SET.has(accountNumber)
}

/** Planreihenfolge: Ziffernstrings, nicht als ganze Zahlen (07 vor 070). */
export function compareAccountNumbers(left: string, right: string): number {
  return left.localeCompare(right, 'en', { numeric: false, sensitivity: 'base' })
}

export function sortAccountsByNumber(accounts: readonly Account[]): Account[] {
  return [...accounts].sort((left, right) =>
    compareAccountNumbers(left.number, right.number),
  )
}

export function accountCategoryLabel(account: Account): string {
  if (isClosingAccount(account.number)) return 'Abschluss'
  return ACCOUNT_TYPE_SHORT_LABELS[account.type]
}

export function accountIncreaseHint(account: Account): string {
  if (isClosingAccount(account.number)) return 'Abschlusskonto'
  if (account.type === 'aktiv' || account.type === 'aufwand') return 'Soll'
  return 'Haben'
}

/** Nur vorhandene Planangaben: Kontengruppe und die dokumentierten USt-Hinweise. */
export function accountNote(account: Account): string {
  if (account.number === '260' || account.number === '480') {
    return `${account.group} · 7 % und 19 %`
  }
  if (account.number === '608') {
    return `${account.group} · auch 0 % ohne Vorsteuer`
  }
  return account.group
}

function normalizeSearch(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
}

export function accountMatchesQuery(account: Account, query: string): boolean {
  const needle = normalizeSearch(query)
  if (!needle) return true
  const number = normalizeSearch(account.number)
  const name = normalizeSearch(account.name)
  const group = normalizeSearch(account.group)
  return number.includes(needle) || name.includes(needle) || group.includes(needle)
}

export function filterAccounts(
  query: string,
  options?: {
    type?: AccountClassFilter
    accounts?: Account[]
  },
): Account[] {
  const accounts = options?.accounts ?? chartOfAccounts
  const type = options?.type ?? 'alle'
  return accounts.filter((account) => {
    if (type !== 'alle' && account.type !== type) return false
    return accountMatchesQuery(account, query)
  })
}

export function groupAccountsByType(
  accounts: readonly Account[],
): { type: AccountType; label: string; accounts: Account[] }[] {
  return ACCOUNT_TYPE_ORDER.map((type) => ({
    type,
    label: ACCOUNT_TYPE_GROUP_LABELS[type],
    accounts: accounts.filter((account) => account.type === type),
  })).filter((group) => group.accounts.length > 0)
}

export function filterKontenAccounts(
  query: string,
  accountClass: KontenClassFilter = 'alle',
  accounts: readonly Account[] = chartOfAccounts,
): Account[] {
  const filtered = accounts.filter((account) => {
    if (accountClass === 'abschluss') {
      if (!isClosingAccount(account.number)) return false
    } else if (accountClass !== 'alle') {
      // Abschlusskonten are typed passiv in the chart but belong only under
      // „Abschlusskonten“ / „Alle“, not under Passivkonten.
      if (isClosingAccount(account.number)) return false
      if (account.type !== accountClass) return false
    }
    return accountMatchesQuery(account, query)
  })
  return sortAccountsByNumber(filtered)
}

/** German result counter for the Konten table. */
export function kontenResultLabel(count: number): string {
  return count === 1 ? '1 Konto' : `${count} Konten`
}
