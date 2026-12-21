import { describe, expect, it } from 'vitest'
import { chartOfAccounts } from './chart-of-accounts'
import {
  accountIncreaseHint,
  accountNote,
  compareAccountNumbers,
  filterAccounts,
  filterKontenAccounts,
  groupAccountsByType,
  kontenResultLabel,
} from './accountSearch'

describe('Kontensuche', () => {
  it('findet Konten über Nummer und deutschen Namen', () => {
    const byNumber = filterAccounts('280')
    expect(byNumber.some((account) => account.number === '280')).toBe(true)

    const byName = filterAccounts('Vorsteuer')
    expect(byName.map((account) => account.number)).toContain('260')

    const byUmlaut = filterAccounts('Guthaben')
    expect(byUmlaut.some((account) => account.number === '280')).toBe(true)
  })

  it('gruppiert nach Aktiv, Passiv, Aufwand und Ertrag', () => {
    const groups = groupAccountsByType(chartOfAccounts)
    expect(groups.map((group) => group.label)).toEqual([
      'Aktivkonten',
      'Passivkonten',
      'Aufwandskonten',
      'Ertragskonten',
    ])
    expect(groups.every((group) => group.accounts.length > 0)).toBe(true)
  })

  it('filtert nach Kontenklasse', () => {
    const aufwand = filterAccounts('', { type: 'aufwand' })
    expect(aufwand.length).toBeGreaterThan(0)
    expect(aufwand.every((account) => account.type === 'aufwand')).toBe(true)
  })

  it('sortiert Kontonummern in Planreihenfolge', () => {
    expect(compareAccountNumbers('07', '070')).toBeLessThan(0)
    expect(compareAccountNumbers('2001', '202')).toBeLessThan(0)
    const numbers = filterKontenAccounts('').map((account) => account.number)
    expect(numbers).toEqual([...numbers].sort(compareAccountNumbers))
  })

  it('filtert die Kontentabelle nach Suche, Klasse und Abschlusskonten', () => {
    const bank = filterKontenAccounts('Bank')
    expect(bank.map((account) => account.number)).toContain('280')
    expect(bank.every((account) => accountMatchesBank(account))).toBe(true)

    const ertrag = filterKontenAccounts('', 'ertrag')
    expect(ertrag.length).toBeGreaterThan(0)
    expect(ertrag.every((account) => account.type === 'ertrag')).toBe(true)

    const abschluss = filterKontenAccounts('', 'abschluss')
    expect(abschluss.map((account) => account.number)).toEqual(['80', '800', '801', '802'])

    const passiv = filterKontenAccounts('', 'passiv')
    expect(passiv.every((account) => account.type === 'passiv')).toBe(true)
    expect(passiv.map((account) => account.number)).not.toContain('802')
    expect(passiv.map((account) => account.number)).not.toContain('801')
    expect(passiv.map((account) => account.number)).not.toContain('800')
    expect(passiv.map((account) => account.number)).not.toContain('80')
  })

  it('nutzt Singular „1 Konto“ im Ergebniszähler', () => {
    expect(kontenResultLabel(1)).toBe('1 Konto')
    expect(kontenResultLabel(0)).toBe('0 Konten')
    expect(kontenResultLabel(12)).toBe('12 Konten')
  })

  it('nennt Zugangsseite und vorhandene Hinweise ohne Saldo', () => {
    const bank = chartOfAccounts.find((account) => account.number === '280')!
    const equity = chartOfAccounts.find((account) => account.number === '300')!
    const expense = chartOfAccounts.find((account) => account.number === '670')!
    const revenue = chartOfAccounts.find((account) => account.number === '501')!
    const closing = chartOfAccounts.find((account) => account.number === '801')!
    const vat = chartOfAccounts.find((account) => account.number === '260')!

    expect(accountIncreaseHint(bank)).toBe('Soll')
    expect(accountIncreaseHint(equity)).toBe('Haben')
    expect(accountIncreaseHint(expense)).toBe('Soll')
    expect(accountIncreaseHint(revenue)).toBe('Haben')
    expect(accountIncreaseHint(closing)).toBe('Abschlusskonto')
    expect(accountNote(vat)).toContain('7 % und 19 %')
    expect(accountNote(bank)).toBe(bank.group)
  })
})

function accountMatchesBank(account: { number: string; name: string; group: string }) {
  const haystack = `${account.number} ${account.name} ${account.group}`.toLowerCase()
  return haystack.includes('bank')
}
