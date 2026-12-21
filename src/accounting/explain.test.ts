import { describe, expect, it } from 'vitest'
import { chartOfAccounts } from '../data/chart-of-accounts'
import { initialJournalEntries } from '../data/journal-entries'
import {
  didacticJournalExplanation,
  explainJournalEntry,
  isDidacticExplanation,
  isRawReceiptExplanation,
} from './explain'
import { validateJournalEntry } from './validateEntry'
import type { JournalEntry } from '../types/accounting'

function paymentEntry(): JournalEntry {
  return {
    id: 'je-pay',
    date: '2026-10-12',
    documentNumber: 'ZE-RE-2026-0001-1',
    description: 'Zahlungseingang zu RE-2026-0001',
    debitAccount: '280',
    creditAccount: '240',
    netAmountCents: 119000,
    vatRate: 0,
    taxAmountCents: 0,
    grossAmountCents: 119000,
    lines: [
      { accountNumber: '280', debitCents: 119000, creditCents: 0 },
      { accountNumber: '240', debitCents: 0, creditCents: 119000 },
    ],
    explanation: 'ZE RE-2026-0001',
    createdAt: '2026-10-12T10:00:00',
  }
}

describe('Journal-Erklärungen', () => {
  it('erkennt rohe Belegcodes und verlangt echte Sätze', () => {
    expect(isRawReceiptExplanation('ZE RE-2026-0001')).toBe(true)
    expect(isRawReceiptExplanation('AR RE-2026-0142 USt 19%')).toBe(true)
    expect(isDidacticExplanation('ZE RE-2026-0001')).toBe(false)
  })

  it('erzeugt für jede Demo-Buchung eine deutsche Erklärung statt eines Belegcodes', () => {
    for (const entry of initialJournalEntries) {
      const text = didacticJournalExplanation(entry)
      expect(isRawReceiptExplanation(text), entry.id).toBe(false)
      expect(isDidacticExplanation(text), `${entry.id}: ${text}`).toBe(true)
      expect(text).not.toMatch(/^ZE\s+RE-/)
      expect(text.toLowerCase()).toMatch(/soll|haben/)
    }
  })

  it('ersetzt ZE RE-2026-0001 durch eine Zahlungs-Erklärung', () => {
    const text = didacticJournalExplanation(paymentEntry())
    expect(text).not.toBe('ZE RE-2026-0001')
    expect(isRawReceiptExplanation(text)).toBe(false)
    expect(text).toMatch(/Bank|Forderung|Zahlungseingang/i)
    expect(text).toMatch(/[.!?]/)
  })

  it('erklärt Vorsteuer und Umsatzsteuer, wenn 260 oder 480 gebucht sind', () => {
    const purchase = validateJournalEntry(
      {
        date: '2026-10-09',
        documentNumber: 'ER-TEST-1',
        description: 'Wareneinkauf Test',
        debitAccount: '608',
        creditAccount: '44',
        netAmountCents: 10000,
        vatRate: 19,
      },
      chartOfAccounts,
    )
    expect(purchase.ok).toBe(true)
    if (!purchase.ok) return
    const purchaseText = explainJournalEntry({
      ...purchase.entry,
      documentNumber: 'ER-TEST-1',
    })
    expect(purchaseText).toMatch(/Vorsteuer/)
    expect(purchaseText).toMatch(/260/)

    const sale = validateJournalEntry(
      {
        date: '2026-10-09',
        documentNumber: 'RE-TEST-1',
        description: 'Warenverkauf Test',
        debitAccount: '240',
        creditAccount: '501',
        netAmountCents: 10000,
        vatRate: 19,
      },
      chartOfAccounts,
    )
    expect(sale.ok).toBe(true)
    if (!sale.ok) return
    const saleText = explainJournalEntry({
      ...sale.entry,
      documentNumber: 'RE-TEST-1',
    })
    expect(saleText).toMatch(/Umsatzsteuer/)
    expect(saleText).toMatch(/480/)
  })

  it('erklärt 260 im Soll als entstehende Vorsteuer-Forderung', () => {
    const text = explainJournalEntry({
      description: 'Wareneinkauf mit Vorsteuer',
      documentNumber: 'ER-260-S',
      debitAccount: '608',
      creditAccount: '44',
      netAmountCents: 10000,
      vatRate: 19,
      taxAmountCents: 1900,
      grossAmountCents: 11900,
      lines: [
        { accountNumber: '608', debitCents: 10000, creditCents: 0 },
        { accountNumber: '260', debitCents: 1900, creditCents: 0 },
        { accountNumber: '44', debitCents: 0, creditCents: 11900 },
      ],
    })
    expect(text).toMatch(/Vorsteuer 260 steht als eigene Sollzeile/)
    expect(text).toMatch(/Forderung gegenüber dem Finanzamt entsteht oder erhöht sich/)
    expect(text).not.toMatch(/Vorsteuer 260 steht als eigene Habenzeile/)
  })

  it('erklärt 260 im Haben als Korrektur und behauptet keine Sollzeile', () => {
    const text = explainJournalEntry({
      description: 'Vorsteuerkorrektur nach Liefererskonto',
      documentNumber: 'ZA-260-H',
      debitAccount: '44',
      creditAccount: '280',
      netAmountCents: 11900,
      vatRate: 0,
      taxAmountCents: 0,
      grossAmountCents: 11900,
      lines: [
        { accountNumber: '44', debitCents: 11900, creditCents: 0 },
        { accountNumber: '280', debitCents: 0, creditCents: 11662 },
        { accountNumber: '6003', debitCents: 0, creditCents: 200 },
        { accountNumber: '260', debitCents: 0, creditCents: 38 },
      ],
    })
    expect(text).toMatch(/Vorsteuer 260 steht als eigene Habenzeile/)
    expect(text).toMatch(/korrigiert, gemindert oder verrechnet/)
    expect(text).not.toMatch(/Sollzeile/)
    expect(text).not.toMatch(/Vorsteueranspruch erhöht/)
  })

  it('erklärt 480 im Haben als entstehende Umsatzsteuer-Verbindlichkeit', () => {
    const text = explainJournalEntry({
      description: 'Warenverkauf mit Umsatzsteuer',
      documentNumber: 'RE-480-H',
      debitAccount: '240',
      creditAccount: '501',
      netAmountCents: 10000,
      vatRate: 19,
      taxAmountCents: 1900,
      grossAmountCents: 11900,
      lines: [
        { accountNumber: '240', debitCents: 11900, creditCents: 0 },
        { accountNumber: '501', debitCents: 0, creditCents: 10000 },
        { accountNumber: '480', debitCents: 0, creditCents: 1900 },
      ],
    })
    expect(text).toMatch(/Umsatzsteuer 480 steht als eigene Habenzeile/)
    expect(text).toMatch(/Verbindlichkeit gegenüber dem Finanzamt entsteht oder erhöht sich/)
    expect(text).not.toMatch(/Umsatzsteuer 480 steht als eigene Sollzeile/)
  })

  it('erklärt 480 im Soll als Korrektur und behauptet keine Habenzeile', () => {
    const text = explainJournalEntry({
      description: 'Rücksendung mit Umsatzsteuerkorrektur',
      documentNumber: 'GU-480-S',
      debitAccount: '5001',
      creditAccount: '240',
      netAmountCents: 200000,
      vatRate: 19,
      taxAmountCents: 38000,
      grossAmountCents: 238000,
      lines: [
        { accountNumber: '5001', debitCents: 200000, creditCents: 0 },
        { accountNumber: '480', debitCents: 38000, creditCents: 0 },
        { accountNumber: '240', debitCents: 0, creditCents: 238000 },
      ],
    })
    expect(text).toMatch(/Umsatzsteuer 480 steht als eigene Sollzeile/)
    expect(text).toMatch(/korrigiert, gemindert oder verrechnet/)
    expect(text).not.toMatch(/Habenzeile/)
    expect(text).not.toMatch(/Steuerschuld erhöht/)
  })
})
