import { describe, expect, it } from 'vitest'
import { chartOfAccounts } from './chart-of-accounts'
import { filterAccounts, groupAccountsByType } from './accountSearch'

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
})
