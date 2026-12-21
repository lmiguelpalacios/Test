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
})
