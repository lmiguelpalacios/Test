import { chartOfAccounts } from '../data/chart-of-accounts'

export interface LernzettelBookingLine {
  accountNumber: string
  side: 'soll' | 'haben'
  amountCents: number
}

export interface LernzettelBookingRule {
  kind: 'booking'
  title: string
  soll: string
  haben: string
  note?: string
}

export interface LernzettelFormulaRule {
  kind: 'formula'
  title: string
  numerator: string
  denominator: string
  note?: string
}

export type LernzettelRule = LernzettelBookingRule | LernzettelFormulaRule

export interface LernzettelBookingEntry {
  title?: string
  lines: LernzettelBookingLine[]
}

export interface LernzettelExample {
  prompt: string
  entries: LernzettelBookingEntry[]
}

export interface Lernzettel {
  id: string
  title: string
  kicker: string
  merksatz: string
  rules: LernzettelRule[]
  example: LernzettelExample
  pitfalls: string[]
  practicePath: string
  practiceLabel: string
  accountNumbers: string[]
  upcoming?: boolean
}

export const LERNZETTEL: Lernzettel[] = [
  {
    id: 'inventur-bilanz',
    title: 'Inventur und Bilanz',
    kicker: 'Grundlagen',
    merksatz:
      'Die Inventur erfasst die Bestände, das Inventar listet sie auf, die Bilanz stellt Vermögen und Kapital gegenüber. Aktiva und Passiva müssen dieselbe Summe haben.',
    rules: [
      {
        kind: 'booking',
        title: 'Drei Schritte',
        soll: 'Inventur = zählen, messen, wiegen',
        haben: 'Inventar = Verzeichnis mit Werten',
        note: 'Die Bilanz verdichtet das Inventar auf Aktiva (Vermögen) und Passiva (Kapital).',
      },
      {
        kind: 'booking',
        title: 'Bilanzgleichung',
        soll: 'Aktiva: Anlage- und Umlaufvermögen',
        haben: 'Passiva: Eigenkapital und Schulden',
        note: 'Summe Aktiva = Summe Passiva. Fehlt eine Seite, stimmt die Erfassung nicht.',
      },
      {
        kind: 'booking',
        title: 'Eröffnung über 800',
        soll: 'Aktivkonten an 800 Eröffnungsbilanz',
        haben: '800 Eröffnungsbilanz an Passivkonten',
        note: 'Anfangsbestände kommen aus der Inventur bzw. der Schlussbilanz des Vorjahres.',
      },
    ],
    example: {
      prompt:
        'Inventur am 01.01.: Geschäftsausstattung 8.000,00 €, Forderungen 2.380,00 €, Bank 15.000,00 €, Kasse 500,00 €, Verbindlichkeiten 3.570,00 €. Eigenkapital als Rest 22.310,00 €. Eröffnung der Aktivkonten:',
      entries: [
        {
          lines: [
            { accountNumber: '087', side: 'soll', amountCents: 800_000 },
            { accountNumber: '240', side: 'soll', amountCents: 238_000 },
            { accountNumber: '280', side: 'soll', amountCents: 1_500_000 },
            { accountNumber: '282', side: 'soll', amountCents: 50_000 },
            { accountNumber: '800', side: 'haben', amountCents: 2_588_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Inventur und Inventar verwechseln: Inventur ist die Tätigkeit, Inventar das Verzeichnis.',
      'Eigenkapital nicht als Rest prüfen — Aktiva minus Schulden muss das Eigenkapital ergeben.',
      'Eröffnung auf der falschen Seite: Aktivkonten stehen im Soll, Passivkonten im Haben.',
    ],
    practicePath: '/ueben/themen/grundlagen',
    practiceLabel: 'Grundlagen üben',
    accountNumbers: ['087', '240', '280', '282', '300', '44', '800'],
  },
  {
    id: 'bestandskonten',
    title: 'Aktiv-, Passiv- und Bestandskonten',
    kicker: 'Bestandskonten',
    merksatz:
      'Bestandskonten führen Anfangsbestand und Endbestand. Aktivkonten mehren sich im Soll, Passivkonten mehren sich im Haben.',
    rules: [
      {
        kind: 'booking',
        title: 'Aktivkonto',
        soll: 'Anfangsbestand und Zugänge',
        haben: 'Abgänge und Schlussbestand (SBK 801)',
        note: 'Beispiele: 280 Bank, 282 Kasse, 240 Forderungen, 087 Geschäftsausstattung.',
      },
      {
        kind: 'booking',
        title: 'Passivkonto',
        soll: 'Abgänge und Schlussbestand (SBK 801)',
        haben: 'Anfangsbestand und Zugänge',
        note: 'Beispiele: 300 Eigenkapital, 44 Verbindlichkeiten, 480 Umsatzsteuer.',
      },
      {
        kind: 'booking',
        title: 'Aktiv-Passiv-Mehrung',
        soll: 'Aktivkonto nimmt zu',
        haben: 'Passivkonto nimmt zu',
        note: 'Einzahlung auf das Bankkonto erhöht Bank und Eigenkapital.',
      },
    ],
    example: {
      prompt: 'Bareinlage 10.000,00 € auf das Bankkonto. Bank steigt, Eigenkapital steigt.',
      entries: [
        {
          lines: [
            { accountNumber: '280', side: 'soll', amountCents: 1_000_000 },
            { accountNumber: '300', side: 'haben', amountCents: 1_000_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Soll und Haben mit „plus“ und „minus“ gleichsetzen — die Seite hängt vom Kontotyp ab.',
      'Forderungen (240) als Passivkonto buchen, weil der Kunde schuldet. Forderungen sind Aktivvermögen.',
      'Verbindlichkeiten (44) im Soll mehren. Zugänge auf Passivkonten stehen im Haben.',
    ],
    practicePath: '/ueben/themen/grundlagen',
    practiceLabel: 'Bestandskonten üben',
    accountNumbers: ['280', '282', '240', '087', '300', '44', '480', '801'],
  },
  {
    id: 'erfolgskonten',
    title: 'Erfolgskonten: Aufwand und Ertrag',
    kicker: 'Erfolgskonten',
    merksatz:
      'Aufwandskonten stehen im Soll, Ertragskonten im Haben. Am Periodenende gehen sie über die GuV (802) und verändern das Eigenkapital.',
    rules: [
      {
        kind: 'booking',
        title: 'Aufwandskonto',
        soll: 'Aufwand entsteht',
        haben: 'Abschluss über 802 G+V',
        note: 'Beispiele: 670 Mieten, 608 Handelswaren, 650 Abschreibungen, 680 Büromaterial.',
      },
      {
        kind: 'booking',
        title: 'Ertragskonto',
        soll: 'Abschluss über 802 G+V',
        haben: 'Ertrag entsteht',
        note: 'Beispiele: 501 Umsatzerlöse Handelswaren, 500 Umsatzerlöse Erzeugnisse, 571 Zinserträge.',
      },
      {
        kind: 'booking',
        title: 'Erfolgswirksamer Zahlungsausgang',
        soll: 'Aufwandskonto',
        haben: '280 Bank oder 282 Kasse',
        note: 'Ohne Umsatzsteuer bleibt der Betrag netto = Zahlbetrag.',
      },
    ],
    example: {
      prompt: 'Büromiete 1.200,00 € ohne Umsatzsteuer per Bank. Aufwand steigt, Bank sinkt.',
      entries: [
        {
          lines: [
            { accountNumber: '670', side: 'soll', amountCents: 120_000 },
            { accountNumber: '280', side: 'haben', amountCents: 120_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Miete auf 280 Bank im Soll buchen — die Bank ist Bestandskonto, die Miete ist Aufwand auf 670.',
      'Erlöse im Soll erfassen. Erträge entstehen im Haben.',
      'Erfolgskonten wie Bestandskonten mit Anfangsbestand führen. Erfolgskonten starten bei null.',
    ],
    practicePath: '/ueben/themen/grundlagen',
    practiceLabel: 'Soll und Haben üben',
    accountNumbers: ['670', '608', '650', '680', '501', '500', '571', '280', '282', '802'],
  },
  {
    id: 'buchungssaetze-belege',
    title: 'Buchungssätze und Belege',
    kicker: 'Laufende Buchführung',
    merksatz:
      'Keine Buchung ohne Beleg. Jeder Buchungssatz nennt zuerst die Sollkonten, dann die Habenkonten, mit Betrag und Buchungstext.',
    rules: [
      {
        kind: 'booking',
        title: 'Satzbau',
        soll: 'Sollkonto Betrag',
        haben: 'an Habenkonto Betrag',
        note: 'Mehrere Konten auf einer Seite sind erlaubt, die Summen müssen gleich sein.',
      },
      {
        kind: 'booking',
        title: 'Zielkauf Handelswaren mit Vorsteuer',
        soll: '608 Aufwand und 260 Vorsteuer',
        haben: '44 Verbindlichkeiten (brutto)',
        note: 'Wareneingang läuft über 608, nicht über ein erfundenes Wareneingangskonto.',
      },
      {
        kind: 'booking',
        title: 'Belegarten',
        soll: 'Eingangsrechnung, Bankbeleg, Quittung',
        haben: 'Ausgangsrechnung, Eigenbeleg',
        note: 'Der Beleg trägt Datum, Betrag, Geschäftspartner und den Vorgang.',
      },
    ],
    example: {
      prompt:
        'Eingangsrechnung Handelswaren 5.000,00 € netto zuzüglich 19 % Vorsteuer, Zielkauf. Brutto 5.950,00 € auf 44.',
      entries: [
        {
          lines: [
            { accountNumber: '608', side: 'soll', amountCents: 500_000 },
            { accountNumber: '260', side: 'soll', amountCents: 95_000 },
            { accountNumber: '44', side: 'haben', amountCents: 595_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Nettobetrag auf 44 buchen und die Vorsteuer vergessen — die Verbindlichkeit ist brutto.',
      'Soll und Haben vertauschen, weil der Beleg „Rechnung“ heißt. Entscheidend ist, wer leistet und wer zahlt.',
      'Ohne Belegnummer oder Datum buchen. Der Buchungssatz muss zum Beleg zurückverfolgbar sein.',
    ],
    practicePath: '/ueben/buchungssaetze',
    practiceLabel: 'Buchungssätze üben',
    accountNumbers: ['608', '260', '44', '501', '480', '240', '280'],
  },
  {
    id: 'umsatzsteuer-vorsteuer',
    title: 'Umsatzsteuer und Vorsteuer',
    kicker: 'Steuerkonten 260 / 480',
    merksatz:
      'Vorsteuer 260 entsteht beim Einkauf im Soll. Umsatzsteuer 480 entsteht beim Verkauf im Haben. Die Zahllast ist Umsatzsteuer minus Vorsteuer.',
    rules: [
      {
        kind: 'booking',
        title: 'Einkauf mit Vorsteuer',
        soll: 'Aufwand oder Bestand netto und 260 Vorsteuer',
        haben: '280 Bank, 282 Kasse oder 44 Verbindlichkeiten brutto',
        note: '260 und 480 gelten im Schulkontenrahmen für 7 % und 19 %. 0 % bucht keine Steuerzeile.',
      },
      {
        kind: 'booking',
        title: 'Verkauf mit Umsatzsteuer',
        soll: '240 Forderungen oder 280 Bank brutto',
        haben: '501 Erlöse netto und 480 Umsatzsteuer',
      },
      {
        kind: 'booking',
        title: 'Zahllast',
        soll: '480 Umsatzsteuer',
        haben: '260 Vorsteuer, Rest an 280 Bank',
        note: 'Übersteigt die Vorsteuer die Umsatzsteuer, bleibt ein Vorsteuerüberhang auf 260.',
      },
    ],
    example: {
      prompt:
        'Warenverkauf auf Ziel 12.000,00 € netto zuzüglich 19 % Umsatzsteuer. Forderung brutto 14.280,00 €.',
      entries: [
        {
          lines: [
            { accountNumber: '240', side: 'soll', amountCents: 1_428_000 },
            { accountNumber: '501', side: 'haben', amountCents: 1_200_000 },
            { accountNumber: '480', side: 'haben', amountCents: 228_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Vorsteuer auf 480 und Umsatzsteuer auf 260 buchen — die Nummern nicht vertauschen.',
      'Beim Verkauf den Bruttobetrag auf 501 setzen. 501 trägt den Nettoerlös, 480 die Steuer.',
      'Ohne-USt-Aufgaben trotzdem mit 260/480 buchen. Ohne Steuerzeile bleibt der Betrag ohne Steuerkonten.',
    ],
    practicePath: '/ueben/themen/umsatzsteuer?ust=mit',
    practiceLabel: 'Umsatzsteuer üben',
    accountNumbers: ['260', '480', '240', '280', '282', '44', '501', '608'],
  },
  {
    id: 'skonto-preisnachlaesse',
    title: 'Skonto und Preisnachlässe',
    kicker: 'Warenbewegung',
    merksatz:
      'Skonto ist ein Preisnachlass für schnelle Zahlung. Liefererskonto mindert den Aufwand über 6003, Kundenskonto mindert den Erlös über 5002. Die Umsatzsteuer wird mitberichtigt.',
    rules: [
      {
        kind: 'booking',
        title: 'Liefererskonto (wir zahlen)',
        soll: '44 Verbindlichkeiten (voller Rechnungsbetrag)',
        haben: '280 Bank (Zahlbetrag), 6003 Lieferskonti (netto), 260 Vorsteuer (Korrektur)',
        note: 'Skontobetrag immer vom Bruttobetrag rechnen, dann in netto und Steuer zerlegen.',
      },
      {
        kind: 'booking',
        title: 'Kundenskonto (Kunde zahlt)',
        soll: '280 Bank, 5002 Kundenskonti, 480 Umsatzsteuer',
        haben: '240 Forderungen (voller Rechnungsbetrag)',
      },
      {
        kind: 'booking',
        title: 'Rabatt und Rücksendung',
        soll: 'Nachlass vor der Zahlung auf 6002 bzw. 5001',
        haben: 'Sofort vom Warenwert absetzen, nicht erst beim Skonto',
        note: 'Rabatt, Rücksendung und Skonto sind drei verschiedene Vorgänge.',
      },
    ],
    example: {
      prompt:
        'Verbindlichkeit 11.900,00 € brutto. Zahlung unter Abzug von 2 % Skonto: 238,00 € brutto = 200,00 € netto + 38,00 € Vorsteuer. Bank 11.662,00 €.',
      entries: [
        {
          lines: [
            { accountNumber: '44', side: 'soll', amountCents: 1_190_000 },
            { accountNumber: '280', side: 'haben', amountCents: 1_166_200 },
            { accountNumber: '6003', side: 'haben', amountCents: 20_000 },
            { accountNumber: '260', side: 'haben', amountCents: 3_800 },
          ],
        },
      ],
    },
    pitfalls: [
      'Skonto vom Nettobetrag rechnen, obwohl die Rechnung brutto ist.',
      'Vorsteuerkorrektur vergessen — mit dem Skonto sinkt auch die Vorsteuer auf 260.',
      'Kundenskonto auf 6003 buchen. 6003 ist Liefererskonto, 5002 ist Kundenskonto.',
    ],
    practicePath: '/ueben/themen/warenbewegung',
    practiceLabel: 'Warenbewegung und Skonto üben',
    accountNumbers: ['44', '280', '6003', '260', '5002', '480', '240', '6002', '5001'],
  },
  {
    id: 'abschreibung-rueckstellung',
    title: 'Abschreibungen und Rückstellungen',
    kicker: 'Jahresabschluss-Vorbereitung',
    merksatz:
      'Abschreibung verteilt Anschaffungskosten auf die Nutzungsdauer. Eine Rückstellung bildet eine ungewisse Verbindlichkeit. Beides ist Aufwand der Periode.',
    rules: [
      {
        kind: 'booking',
        title: 'Lineare direkte AfA',
        soll: '650 Abschreibungen auf Sachanlagen',
        haben: 'Anlagekonto, z. B. 071 Maschinen oder 087 Geschäftsausstattung',
        note: 'Jahres-AfA = Anschaffungskosten / Nutzungsdauer. Unterjährig monatsgenau rechnen.',
      },
      {
        kind: 'booking',
        title: 'Rückstellung bilden',
        soll: '698 Zuführung zu Rückstellungen für Gewährleistung',
        haben: '39 Sonstige Rückstellungen',
        note: 'Die Rückstellung ist Passivkonto: Zugang im Haben.',
      },
      {
        kind: 'booking',
        title: 'GWG',
        soll: '654 Abschreibungen auf geringwertige Wirtschaftsgüter',
        haben: '089 Geringwertige Wirtschaftsgüter',
        note: '089 und 654 gehören zusammen; nicht mit 650 vermischen.',
      },
    ],
    example: {
      prompt:
        'Maschine 071, Anschaffung 12.000,00 €, Nutzungsdauer 4 Jahre, lineare AfA. Jahresbetrag 3.000,00 €.',
      entries: [
        {
          lines: [
            { accountNumber: '650', side: 'soll', amountCents: 300_000 },
            { accountNumber: '071', side: 'haben', amountCents: 300_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'AfA auf 280 Bank buchen — Abschreibung ist unbar, die Bank bleibt unberührt.',
      'Rückstellung im Soll auf 39 bilden. 39 nimmt im Haben zu.',
      'Volle Jahres-AfA buchen, obwohl die Maschine erst im Oktober angeschafft wurde.',
    ],
    practicePath: '/ueben/themen/anschaffung-afa',
    practiceLabel: 'AfA und Anschaffung üben',
    accountNumbers: ['650', '071', '087', '698', '39', '654', '089'],
  },
  {
    id: 'kontenabschluss',
    title: 'Kontenabschluss, SBK und GuV',
    kicker: 'Abschluss',
    merksatz:
      'Erfolgskonten schließen über die GuV (802), Bestandskonten über die Schlussbilanz (801). Der Saldo der GuV ist Gewinn oder Verlust und geht ins Eigenkapital.',
    rules: [
      {
        kind: 'booking',
        title: 'Erträge abschließen',
        soll: 'Ertragskonto, z. B. 501',
        haben: '802 G+V',
      },
      {
        kind: 'booking',
        title: 'Aufwendungen abschließen',
        soll: '802 G+V',
        haben: 'Aufwandskonto, z. B. 670',
      },
      {
        kind: 'booking',
        title: 'Gewinn und Schlussbilanz',
        soll: '802 G+V (Gewinn) bzw. Aktivkonto an 801',
        haben: '300 Eigenkapital bzw. 801 an Passivkonto',
        note: 'Verlust: 300 an 802. 335 Bilanzergebnis nutzen, wenn die Aufgabe das Bilanzergebnis verlangt.',
      },
    ],
    example: {
      prompt:
        'GuV: Erlöse 501 12.000,00 €, Miete 670 1.200,00 €. Gewinn 10.800,00 €. Abschluss der Erlöse, des Aufwands und der GuV:',
      entries: [
        {
          title: 'Erlöse abschließen: 501 an 802',
          lines: [
            { accountNumber: '501', side: 'soll', amountCents: 1_200_000 },
            { accountNumber: '802', side: 'haben', amountCents: 1_200_000 },
          ],
        },
        {
          title: 'Mietaufwand abschließen: 802 an 670',
          lines: [
            { accountNumber: '802', side: 'soll', amountCents: 120_000 },
            { accountNumber: '670', side: 'haben', amountCents: 120_000 },
          ],
        },
        {
          title: 'Gewinnabschluss: 802 an 300',
          lines: [
            { accountNumber: '802', side: 'soll', amountCents: 1_080_000 },
            { accountNumber: '300', side: 'haben', amountCents: 1_080_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Bestandskonten über 802 abschließen. 802 ist nur für Erfolgskonten, 801 für Bestandskonten.',
      'Gewinn auf 300 im Soll buchen. Gewinn erhöht das Eigenkapital im Haben: 802 an 300.',
      'GuV und Bilanz mit ungleichen Summen stehen lassen — beide Seiten müssen schließen.',
    ],
    practicePath: '/ueben/abschluss',
    practiceLabel: 'Kontenabschluss üben',
    accountNumbers: ['501', '670', '802', '801', '300', '335'],
  },
  {
    id: 'bwl-kennzahlen',
    title: 'BWL-Kennzahlen',
    kicker: 'Ausblick',
    merksatz:
      'Kennzahlen verdichten Bilanz und GuV. Sie ersetzen keine Buchung: zuerst müssen Bestand und Erfolg korrekt stehen, danach lassen sich Quoten und Liquidität lesen.',
    rules: [
      {
        kind: 'formula',
        title: 'Eigenkapitalquote',
        numerator: 'Eigenkapital 300 (ggf. mit 335)',
        denominator: 'Gesamtkapital (Bilanzsumme)',
        note: 'Eigenkapitalquote = Eigenkapital / Gesamtkapital. Je höher die Quote, desto unabhängiger ist das Unternehmen von Gläubigern.',
      },
      {
        kind: 'formula',
        title: 'Liquidität 1. Grades',
        numerator: 'Flüssige Mittel 280 Bank + 282 Kasse',
        denominator: 'kurzfristige Verbindlichkeiten, z. B. 44',
        note: 'Liquidität 1. Grades = liquide Mittel / kurzfristige Verbindlichkeiten. Die Kennzahl misst, ob fällige Schulden sofort zahlbar sind.',
      },
      {
        kind: 'formula',
        title: 'Nächster Schritt',
        numerator: 'Interaktive Kennzahlen-Aufgaben',
        denominator: 'folgen unter Üben → BWL-Kennzahlen',
        note: 'Bis dahin gelten die Buchungsregeln der übrigen Lernzettel als Grundlage.',
      },
    ],
    example: {
      prompt:
        'Nach der Einlage stehen 10.000,00 € auf 280 Bank und 10.000,00 € auf 300 Eigenkapital. Bilanzsumme 10.000,00 €, Eigenkapitalquote 100 %. Zugrunde liegende Buchung:',
      entries: [
        {
          lines: [
            { accountNumber: '280', side: 'soll', amountCents: 1_000_000 },
            { accountNumber: '300', side: 'haben', amountCents: 1_000_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Kennzahlen aus unfertigen Konten lesen — erst Abschluss, dann Quote.',
      'Umsatzsteuer 480 und Vorsteuer 260 in der Liquidität vergessen oder doppelt zählen.',
      'Eigenkapitalquote mit der Umsatzrendite verwechseln. Die eine kommt aus der Bilanz, die andere aus der GuV.',
    ],
    practicePath: '/ueben/kennzahlen',
    practiceLabel: 'Zum Kennzahlen-Bereich',
    accountNumbers: ['300', '335', '280', '282', '44', '480', '260'],
    upcoming: true,
  },
]

const ACCOUNT_NUMBERS = new Set(chartOfAccounts.map((account) => account.number))

export function getLernzettel(id: string): Lernzettel | undefined {
  return LERNZETTEL.find((sheet) => sheet.id === id)
}

export function isLernzettelId(id: string): boolean {
  return LERNZETTEL.some((sheet) => sheet.id === id)
}

export function lernzettelPath(id: string): string {
  return `/lernen/${id}`
}

export function accountLabel(accountNumber: string): string {
  const account = chartOfAccounts.find((item) => item.number === accountNumber)
  return account ? `${account.number} ${account.name}` : accountNumber
}

export function accountShortLabel(accountNumber: string): string {
  const account = chartOfAccounts.find((item) => item.number === accountNumber)
  if (!account) return accountNumber
  const shortName = account.name.split('(')[0]?.trim() || account.name
  return `${account.number} ${shortName}`
}

export function exampleBookingLines(sheet: Lernzettel): LernzettelBookingLine[] {
  return sheet.example.entries.flatMap((entry) => entry.lines)
}

export function bookingEntryIsBalanced(entry: LernzettelBookingEntry): boolean {
  const soll = entry.lines
    .filter((line) => line.side === 'soll')
    .reduce((sum, line) => sum + line.amountCents, 0)
  const haben = entry.lines
    .filter((line) => line.side === 'haben')
    .reduce((sum, line) => sum + line.amountCents, 0)
  return soll === haben && soll > 0
}

export function collectLernzettelAccounts(sheet: Lernzettel): string[] {
  const fromLines = exampleBookingLines(sheet).map((line) => line.accountNumber)
  return [...new Set([...sheet.accountNumbers, ...fromLines])]
}

export function unknownLernzettelAccounts(sheet: Lernzettel): string[] {
  return collectLernzettelAccounts(sheet).filter((number) => !ACCOUNT_NUMBERS.has(number))
}

export function exampleIsBalanced(sheet: Lernzettel): boolean {
  return (
    sheet.example.entries.length > 0 &&
    sheet.example.entries.every((entry) => bookingEntryIsBalanced(entry))
  )
}

export function isBookingRule(rule: LernzettelRule): rule is LernzettelBookingRule {
  return rule.kind === 'booking'
}

export function isFormulaRule(rule: LernzettelRule): rule is LernzettelFormulaRule {
  return rule.kind === 'formula'
}

export function formatEuroFromCents(amountCents: number): string {
  return (amountCents / 100).toLocaleString('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}
