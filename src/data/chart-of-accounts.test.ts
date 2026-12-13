import { describe, expect, it } from 'vitest'
import { chartOfAccounts } from './chart-of-accounts'

describe('Schulkontenrahmen Industrie', () => {
  it('führt 198 eindeutige Plannummern ohne Ergänzung', () => {
    const numbers = chartOfAccounts.map((account) => account.number)
    expect(numbers).toHaveLength(198)
    expect(new Set(numbers).size).toBe(198)
  })

  it('behält die Planbezeichnungen der Referenzkonten', () => {
    const byNumber = new Map(chartOfAccounts.map((account) => [account.number, account.name]))
    expect(byNumber.get('260')).toBe('Vorsteuer')
    expect(byNumber.get('280')).toBe('Guthaben bei Kreditinstituten (Bank)')
    expect(byNumber.get('300')).toBe('Eigenkapital / Kapital A / Gezeichnetes Kapital')
    expect(byNumber.get('480')).toBe('Umsatzsteuer')
    expect(byNumber.get('2003')).toBe('Liefererskonti')
    expect(byNumber.get('6003')).toBe('Lieferskonti')
    expect(byNumber.get('367')).toBe('Einzelwertberichtigung zu Forderungen')
    expect(byNumber.get('368')).toBe('Pauschalwertberichtigungen zu Forderungen')
    expect(byNumber.get('089')).toBe('Geringwertige Wirtschaftsgüter')
    expect(byNumber.get('698')).toBe('Zuführung zu Rückstellungen für Gewährleistung')
  })

  it('legt keine in der Referenz genannten Nicht-Plan-Nummern an', () => {
    const numbers = new Set(chartOfAccounts.map((account) => account.number))
    for (const extra of ['2008', '5012', '6021', '6032', '6034', '2600', '2800']) {
      expect(numbers.has(extra)).toBe(false)
    }
  })
})
