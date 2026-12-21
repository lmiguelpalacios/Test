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
