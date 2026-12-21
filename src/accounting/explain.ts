import type { Account, JournalEntry, JournalEntryDraft, JournalLine, VatRate } from '../types/accounting'
import { chartOfAccounts, getAccountMap } from '../data/chart-of-accounts'
import { formatCents } from './money'
import { calculateTaxCents } from './vat'

const RECEIPT_CODE_ONLY =
  /^(?:ZE|ZA|AR|ER)(?:\s+|[-:])[A-Z0-9][A-Z0-9./-]*$/i

function accountLabel(account: Account | undefined, number: string): string {
  if (!account) return `Konto ${number}`
  return `${account.number} ${account.name}`
}

export function isRawReceiptExplanation(text: string | undefined | null): boolean {
  const value = (text ?? '').trim()
  if (!value) return true
  if (RECEIPT_CODE_ONLY.test(value)) return true
  if (/^(?:ZE|ZA|AR|ER)\b/i.test(value) && value.length < 48 && !/[.!?…]/.test(value)) {
    return true
  }
  const words = value.split(/\s+/).filter(Boolean)
  if (words.length <= 3 && !/[.!?…]/.test(value)) return true
  return false
}

export function isDidacticExplanation(text: string | undefined | null): boolean {
  const value = (text ?? '').trim()
  if (isRawReceiptExplanation(value)) return false
  if (value.length < 40) return false
  if (!/[.!?…]/.test(value)) return false
  return /soll|haben|steigt|sinkt|aufwand|ertrag|vorsteuer|umsatzsteuer|forderung|verbindlichkeit/i.test(
    value,
  )
}

export function explainBooking(
  draft: JournalEntryDraft,
  debit: Account,
  credit: Account,
  taxCents: number,
): string {
  const net = formatCents(draft.netAmountCents)
  const tax = formatCents(taxCents)
  const gross = formatCents(draft.netAmountCents + taxCents)
  const soll = accountLabel(debit, draft.debitAccount)
  const haben = accountLabel(credit, draft.creditAccount)
  const vatNote = vatSentence(draft.vatRate, tax)
  const event = draft.description.trim()
    ? `Geschäftsvorfall: ${draft.description.trim()}.`
    : 'Dieser Buchungssatz bildet den vorliegenden Geschäftsvorfall ab.'

  if (debit.type === 'aufwand' && (credit.type === 'passiv' || credit.group === 'Finanzkonten')) {
    return (
      `${event} Aufwandskontierung: Soll ${soll} (${net}) erhöht den Aufwand. ` +
      (draft.vatRate > 0
        ? `Vorsteuer 260 wird separat im Soll gebucht (${tax}), weil die gezahlte Steuer als Forderung gegenüber dem Finanzamt entsteht. Haben ${haben} mit ${gross} (Brutto). `
        : `Haben ${haben} mit ${net}. `) +
      vatNote +
      ` Begründung: Einkauf oder Ausgabe belastet das Ergebnis; die Gegenbuchung steht auf Verbindlichkeit oder Bank.`
    )
  }

  if (credit.type === 'ertrag' && (debit.type === 'aktiv' || debit.group === 'Finanzkonten' || debit.group === 'Forderungen')) {
    return (
      `${event} Erlöskontierung: Haben ${haben} (${net}) erhöht den Ertrag. ` +
      (draft.vatRate > 0
        ? `Umsatzsteuer 480 wird separat im Haben gebucht (${tax}), weil die vereinnahmte Steuer eine Verbindlichkeit gegenüber dem Finanzamt ist. Soll ${soll} mit ${gross} (Bruttoforderung oder -zahlung). `
        : `Soll ${soll} mit ${net}. `) +
      vatNote +
      ` Begründung: Verkaufserlöse stehen im Haben; die Gegenbuchung erhöht Forderung oder Bank.`
    )
  }

  if (debit.group === 'Finanzkonten' && credit.group === 'Forderungen') {
    return (
      `${event} Zahlungseingang: Soll ${soll} (${gross}) erhöht den Bank- oder Kassenbestand, ` +
      `Haben ${haben} mindert die Forderung. ${vatNote} ` +
      `Begründung: Der Kunde begleicht eine offene Rechnung — es entsteht kein neuer Ertrag.`
    )
  }

  if (debit.group === 'Verbindlichkeiten' && credit.group === 'Finanzkonten') {
    return (
      `${event} Zahlungsausgang: Soll ${soll} (${gross}) mindert die Verbindlichkeit, ` +
      `Haben ${haben} mindert den Bank- oder Kassenbestand. ${vatNote} ` +
      `Begründung: Eine Lieferantenrechnung wird beglichen, ohne den Aufwand erneut zu buchen.`
    )
  }

  return (
    `${event} Buchung Soll ${soll} gegen Haben ${haben} über Netto ${net}` +
    (draft.vatRate > 0 ? `, Steuer ${tax}, Brutto ${gross}` : '') +
    `. ${vatNote} ` +
    `Die Konten wurden so gewählt, dass Soll und Haben ausgeglichen sind.`
  )
}

function vatSentence(rate: VatRate, taxFormatted: string): string {
  if (rate === 0) {
    return 'Kein Umsatzsteuerausweis (0 %).'
  }
  return `USt-Satz ${rate} % → Steuerbetrag ${taxFormatted}.`
}

function lineAmount(line: JournalLine): number {
  return line.debitCents > 0 ? line.debitCents : line.creditCents
}

function sideOf(line: JournalLine): 'soll' | 'haben' {
  return line.debitCents > 0 ? 'soll' : 'haben'
}

function taxLineNote(line: JournalLine): string {
  const side = sideOf(line)
  if (line.accountNumber === '260') {
    return side === 'soll'
      ? ' Die Vorsteuer 260 steht als eigene Sollzeile: Die Vorsteuer-Forderung gegenüber dem Finanzamt entsteht oder erhöht sich.'
      : ' Die Vorsteuer 260 steht als eigene Habenzeile: Die Vorsteuer wird korrigiert, gemindert oder verrechnet.'
  }
  if (line.accountNumber === '480') {
    return side === 'haben'
      ? ' Die Umsatzsteuer 480 steht als eigene Habenzeile: Die Umsatzsteuer-Verbindlichkeit gegenüber dem Finanzamt entsteht oder erhöht sich.'
      : ' Die Umsatzsteuer 480 steht als eigene Sollzeile: Die Umsatzsteuer wird korrigiert, gemindert oder verrechnet.'
  }
  return ''
}

function hasTaxLine(lines: readonly JournalLine[]): boolean {
  return lines.some((line) => line.accountNumber === '260' || line.accountNumber === '480')
}

function effectSentence(account: Account | undefined, line: JournalLine): string {
  const label = accountLabel(account, line.accountNumber)
  const amount = formatCents(lineAmount(line))
  const side = sideOf(line)
  const sideWord = side === 'soll' ? 'Soll' : 'Haben'

  if (line.accountNumber === '260') {
    return side === 'soll'
      ? `Vorsteuer ${label} steht mit ${amount} im Soll: Die beim Einkauf gezahlte Steuer ist eine Forderung gegenüber dem Finanzamt und erhöht den Vorsteuerbestand.`
      : `Vorsteuer ${label} steht mit ${amount} im Haben: Der Vorsteuerbestand sinkt, etwa bei der Verrechnung mit der Umsatzsteuer.`
  }

  if (line.accountNumber === '480') {
    return side === 'haben'
      ? `Umsatzsteuer ${label} steht mit ${amount} im Haben: Die beim Verkauf vereinnahmte Steuer ist eine Verbindlichkeit gegenüber dem Finanzamt.`
      : `Umsatzsteuer ${label} steht mit ${amount} im Soll: Die Umsatzsteuerverbindlichkeit sinkt, etwa bei Skonto, Rücksendung oder Zahllastverrechnung.`
  }

  if (!account) {
    return `${label} wird mit ${amount} im ${sideWord} gebucht.`
  }

  if (account.type === 'aktiv') {
    return side === 'soll'
      ? `Aktivkonto ${label} steigt im Soll um ${amount}.`
      : `Aktivkonto ${label} sinkt im Haben um ${amount}.`
  }
  if (account.type === 'passiv') {
    return side === 'haben'
      ? `Passivkonto ${label} steigt im Haben um ${amount}.`
      : `Passivkonto ${label} sinkt im Soll um ${amount}.`
  }
  if (account.type === 'aufwand') {
    return side === 'soll'
      ? `Aufwandskonto ${label} steigt im Soll um ${amount} und belastet das Periodenergebnis.`
      : `Aufwandskonto ${label} wird im Haben um ${amount} gemindert.`
  }
  return side === 'haben'
    ? `Ertragskonto ${label} steigt im Haben um ${amount} und erhöht das Periodenergebnis.`
    : `Ertragskonto ${label} wird im Soll um ${amount} gemindert.`
}

/** Didaktische Erklärung aus den Journalzeilen — unabhängig vom gespeicherten Kurzcode. */
export function explainJournalEntry(
  entry: Pick<
    JournalEntry,
    | 'description'
    | 'documentNumber'
    | 'debitAccount'
    | 'creditAccount'
    | 'netAmountCents'
    | 'vatRate'
    | 'taxAmountCents'
    | 'grossAmountCents'
    | 'lines'
  >,
  accounts: Account[] = chartOfAccounts,
): string {
  const map = getAccountMap(accounts)
  const event = entry.description.trim()
    ? `Geschäftsvorfall: ${entry.description.trim()}.`
    : 'Dieser Buchungssatz bildet den vorliegenden Geschäftsvorfall ab.'

  const debit = map.get(entry.debitAccount)
  const credit = map.get(entry.creditAccount)
  if (
    debit &&
    credit &&
    entry.lines.length <= 3 &&
    !hasTaxLine(entry.lines)
  ) {
    const generated = explainBooking(
      {
        date: '2026-01-01',
        documentNumber: entry.documentNumber,
        description: entry.description,
        debitAccount: entry.debitAccount,
        creditAccount: entry.creditAccount,
        netAmountCents: entry.netAmountCents,
        vatRate: entry.vatRate,
      },
      debit,
      credit,
      entry.taxAmountCents,
    )
    if (isDidacticExplanation(generated)) return generated
  }

  const lineSentences = entry.lines.map((line) => effectSentence(map.get(line.accountNumber), line))
  const taxNotes = entry.lines
    .filter((line) => line.accountNumber === '260' || line.accountNumber === '480')
    .map(taxLineNote)
    .join('')
  const taxNote =
    taxNotes ||
    (entry.vatRate === 0 ? ' Es wird keine Umsatzsteuer ausgewiesen.' : '')

  return `${event} ${lineSentences.join(' ')}${taxNote} Soll und Haben sind ausgeglichen.`
}

export function didacticJournalExplanation(
  entry: JournalEntry,
  accounts: Account[] = chartOfAccounts,
): string {
  if (isDidacticExplanation(entry.explanation) && !isRawReceiptExplanation(entry.explanation)) {
    return entry.explanation
  }
  return explainJournalEntry(entry, accounts)
}

export function explainTaxCents(netCents: number, vatRate: VatRate): number {
  return calculateTaxCents(netCents, vatRate)
}
