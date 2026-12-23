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

export type LernzettelDiagramId =
  | 'klr-break-even'
  | 'klr-relativer-db'
  | 'inv-kritische-menge'
  | 'marketing-plz'
  | 'marketing-bcg'
  | 'fin-darlehensarten'
  | 'fin-leasing-korridor'
  | 'ag-organigramm'
  | 'ja-strukturbilanz'
  | 'beschaffung-abc'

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
  diagrams?: LernzettelDiagramId[]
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
    kicker: 'Auswertung',
    merksatz:
      'Kennzahlen verdichten Bilanz und GuV. Zuerst müssen Bestand und Erfolg korrekt stehen, danach lassen sich Kapitalstruktur, Anlagendeckung, Liquidität und Rentabilität lesen. Jede Formel ist Zähler geteilt durch Nenner, meist mal 100.',
    rules: [
      {
        kind: 'formula',
        title: 'Eigenkapitalquote',
        numerator: 'Eigenkapital 300',
        denominator: 'Gesamtkapital (Bilanzsumme)',
        note: 'Eigenkapitalquote = Eigenkapital / Gesamtkapital × 100. Beispiel: 55.000 / 100.000 × 100 = 55,0 %. Je höher die Quote, desto unabhängiger ist das Unternehmen von Gläubigern.',
      },
      {
        kind: 'formula',
        title: 'Fremdkapitalquote',
        numerator: 'Fremdkapital, z. B. 42 + 44',
        denominator: 'Gesamtkapital (Bilanzsumme)',
        note: 'Fremdkapitalquote = Fremdkapital / Gesamtkapital × 100. Beispiel: 45.000 / 100.000 × 100 = 45,0 %. Eigenkapitalquote und Fremdkapitalquote ergeben zusammen 100 %.',
      },
      {
        kind: 'formula',
        title: 'Verschuldungsgrad',
        numerator: 'Fremdkapital',
        denominator: 'Eigenkapital',
        note: 'Verschuldungsgrad = Fremdkapital / Eigenkapital × 100. Beispiel: 45.000 / 55.000 × 100 = 81,8 %. Unter 100 % übersteigt das Eigenkapital das Fremdkapital.',
      },
      {
        kind: 'formula',
        title: 'Deckungsgrad A (Anlagendeckung I)',
        numerator: 'Eigenkapital',
        denominator: 'Anlagevermögen',
        note: 'Deckungsgrad A = Eigenkapital / Anlagevermögen × 100. Beispiel: 48.000 / 80.000 × 100 = 60,0 %. Unter 100 % deckt das Eigenkapital das Anlagevermögen nicht allein.',
      },
      {
        kind: 'formula',
        title: 'Deckungsgrad B (Anlagendeckung II)',
        numerator: 'Eigenkapital + langfristiges Fremdkapital 42',
        denominator: 'Anlagevermögen',
        note: 'Deckungsgrad B = (Eigenkapital + langfristiges Fremdkapital) / Anlagevermögen × 100. Beispiel: (55.000 + 30.000) / 40.000 × 100 = 212,5 %. Über 100 % ist die goldene Bilanzregel im weiteren Sinn erfüllt.',
      },
      {
        kind: 'formula',
        title: 'Liquidität 1. Grades',
        numerator: 'Flüssige Mittel 280 Bank + 282 Kasse',
        denominator: 'kurzfristige Verbindlichkeiten 44',
        note: 'Liquidität 1. Grades = flüssige Mittel / kurzfristige Verbindlichkeiten × 100. Beispiel: 10.000 / 30.000 × 100 = 33,3 %. Die Kennzahl misst die sofortige Zahlungsfähigkeit.',
      },
      {
        kind: 'formula',
        title: 'Liquidität 2. Grades',
        numerator: 'Flüssige Mittel + kurzfristige Forderungen 240',
        denominator: 'kurzfristige Verbindlichkeiten 44',
        note: 'Liquidität 2. Grades = (flüssige Mittel + Forderungen) / kurzfristige Verbindlichkeiten × 100. Beispiel: 42.000 / 15.000 × 100 = 280,0 %.',
      },
      {
        kind: 'formula',
        title: 'Liquidität 3. Grades',
        numerator: 'Umlaufvermögen',
        denominator: 'kurzfristige Verbindlichkeiten 44',
        note: 'Liquidität 3. Grades = Umlaufvermögen / kurzfristige Verbindlichkeiten × 100. Beispiel: 40.000 / 30.000 × 100 = 133,3 %. Vorräte zählen mit, sind aber nicht sofort zahlungswirksam.',
      },
      {
        kind: 'formula',
        title: 'Eigenkapitalrentabilität',
        numerator: 'Jahresüberschuss',
        denominator: 'Eigenkapital',
        note: 'Eigenkapitalrentabilität = Jahresüberschuss / Eigenkapital × 100. Beispiel: 27.000 / 55.000 × 100 = 49,1 %.',
      },
      {
        kind: 'formula',
        title: 'Gesamtkapitalrentabilität',
        numerator: 'Jahresüberschuss + Fremdkapitalzinsen 751',
        denominator: 'Gesamtkapital (Bilanzsumme)',
        note: 'Gesamtkapitalrentabilität = (Jahresüberschuss + Zinsaufwand) / Gesamtkapital × 100. Beispiel: (17.800 + 4.200) / 120.000 × 100 = 18,3 %.',
      },
      {
        kind: 'formula',
        title: 'Umsatzrentabilität',
        numerator: 'Jahresüberschuss',
        denominator: 'Umsatzerlöse 501',
        note: 'Umsatzrentabilität = Jahresüberschuss / Umsatzerlöse × 100. Beispiel: 27.000 / 180.000 × 100 = 15,0 %.',
      },
    ],
    example: {
      prompt:
        'Mini-Bilanz: Eigenkapital 55.000,00 €, Gesamtkapital 100.000,00 €, Eigenkapitalquote 55,0 %. Nach der Einlage stehen 10.000,00 € auf 280 Bank und 10.000,00 € auf 300 Eigenkapital. Zugrunde liegende Buchung der Einlage:',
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
      'Zähler und Nenner vertauschen. Die Eigenkapitalquote teilt Eigenkapital durch Gesamtkapital, nicht umgekehrt.',
      'Bei der Gesamtkapitalrentabilität die Zinsen 751 im Zähler vergessen.',
      'Liquidität 1. Grades mit Liquidität 3. Grades verwechseln: Vorräte gehören erst in die dritte Stufe.',
    ],
    practicePath: '/ueben/kennzahlen',
    practiceLabel: 'Kennzahlen üben',
    accountNumbers: ['300', '42', '44', '071', '087', '240', '280', '282', '501', '751'],
  },
  {
    id: 'degressive-afa-gwg',
    title: 'Degressive AfA und GWG',
    kicker: 'Jahresabschluss',
    merksatz:
      'Degressiv fällt die AfA vom Restbuchwert; sinnvoll ist der Wechsel auf linear, sobald die lineare Rest-AfA höher liegt. GWG unter 250 € gehen sofort in den Aufwand, bis 800 € ist Sofortabschreibung zulässig, alternativ Sammelposten mit 20 % über fünf Jahre.',
    rules: [
      {
        kind: 'formula',
        title: 'Degressive AfA',
        numerator: 'Restbuchwert × degressiver Prozentsatz',
        denominator: '1',
        note: 'Maximal das Dreifache der linearen AfA und höchstens 30 % (je nach Anschaffungsjahr/Rechtslage im Unterricht).',
      },
      {
        kind: 'booking',
        title: 'Direkte Abschreibung',
        soll: '650 Abschreibungen auf Sachanlagen',
        haben: '071 Maschinen (oder 084 Fuhrpark)',
        note: 'Direkte Methode: Anlagekonto wird gemindert.',
      },
      {
        kind: 'booking',
        title: 'GWG Sofortabschreibung',
        soll: '654 Abschreibungen auf GWG',
        haben: '089 Geringwertige Wirtschaftsgüter',
        note: 'Nach Aktivierung auf 089 im zulässigen Intervall.',
      },
    ],
    example: {
      prompt:
        'Rheinwerk AG: Maschine AK 48.000,00 €, degressiv 25 %. AfA Jahr 1 = 12.000,00 €. Buchung:',
      entries: [
        {
          lines: [
            { accountNumber: '650', side: 'soll', amountCents: 1_200_000 },
            { accountNumber: '071', side: 'haben', amountCents: 1_200_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Wechselzeitpunkt vergessen: linearer Restbetrag = Restbuchwert / Restnutzungsdauer.',
      'Sammelposten pro rata kürzen — im Zugangsjahr wird voll abgeschrieben.',
      'GWG unter 250 € auf 089 aktivieren, obwohl Sofortaufwand greift.',
    ],
    practicePath: '/ueben/themen/degressiv-gwg',
    practiceLabel: 'Degressiv & GWG üben',
    accountNumbers: ['650', '071', '654', '089', '680'],
  },
  {
    id: 'vorratsbewertung-verfahren',
    title: 'Vorratsbewertung',
    kicker: 'Jahresabschluss',
    merksatz:
      'Durchschnitt, FIFO und LIFO verteilen Anschaffungskosten auf Abgang und Endbestand. Im Umlaufvermögen gilt das strenge Niederstwertprinzip: liegt der Stichtagswert darunter, muss abgeschrieben werden.',
    rules: [
      {
        kind: 'formula',
        title: 'Gewogener Durchschnitt',
        numerator: 'Anfangsbestandswert + Zugangswerte',
        denominator: 'Anfangsbestand Menge + Zugangsmenge',
        note: 'Endbestand = Restmenge × Durchschnittspreis.',
      },
      {
        kind: 'booking',
        title: 'Niederstwertabschreibung',
        soll: '653 Abschreibungen auf UV',
        haben: '221 Handelswaren',
        note: 'Differenz Buchwert minus beizulegender Wert.',
      },
      {
        kind: 'booking',
        title: 'Bestandsmehrung fertige Erzeugnisse',
        soll: '220 Fertige Erzeugnisse',
        haben: '522 Bestandsveränderungen',
        note: 'Minderung umgekehrt: 522 an 220.',
      },
    ],
    example: {
      prompt:
        'Alster KG: Niederstwert — Buchwert 28.400,00 €, Börsenpreis 25.900,00 €. Abschreibung 2.500,00 €:',
      entries: [
        {
          lines: [
            { accountNumber: '653', side: 'soll', amountCents: 250_000 },
            { accountNumber: '221', side: 'haben', amountCents: 250_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'FIFO und LIFO vertauschen: FIFO belässt die jüngsten Preise im Endbestand.',
      'Niederstwert im UV als Wahlrecht behandeln — es ist streng/pflichtig.',
      'Bestandsveränderung mit dem Wareneinkauf 608 vermischen.',
    ],
    practicePath: '/ueben/themen/vorratsbewertung',
    practiceLabel: 'Vorräte üben',
    accountNumbers: ['221', '220', '522', '653'],
  },
  {
    id: 'forderungs-wertberichtigung',
    title: 'Wertberichtigungen auf Forderungen',
    kicker: 'Jahresabschluss',
    merksatz:
      'Zweifelhafte Forderungen werden auf 241 umgebucht. Die EWB mindert den erwarteten Nettoausfall über 6952/367, die PWB pauschal über 6953/368. Die Umsatzsteuer wird erst bei endgültiger Uneinbringlichkeit korrigiert.',
    rules: [
      {
        kind: 'booking',
        title: 'Umbuchung zweifelhaft',
        soll: '241 Zweifelhafte Forderungen',
        haben: '240 Forderungen a. LL.',
        note: 'Bruttobetrag inklusive USt.',
      },
      {
        kind: 'booking',
        title: 'Einstellung EWB',
        soll: '6952 Einstellung in EWB',
        haben: '367 Einzelwertberichtigung',
        note: 'Nur Nettoerwartungswert — keine USt-Korrektur.',
      },
      {
        kind: 'booking',
        title: 'Uneinbringlichkeit',
        soll: '6951 Abschreibung + 480 Umsatzsteuer',
        haben: '241 Zweifelhafte Forderungen',
        note: 'Nettoaufwand und USt-Korrektur gemeinsam.',
      },
    ],
    example: {
      prompt:
        'EWB 2.400,00 € auf zweifelhaft gewordene Forderung: 6952 an 367.',
      entries: [
        {
          lines: [
            { accountNumber: '6952', side: 'soll', amountCents: 240_000 },
            { accountNumber: '367', side: 'haben', amountCents: 240_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'USt schon bei der EWB-Einstellung korrigieren.',
      'PWB vom Bruttobetrag inklusive bereits einzelwertberichtigter Forderungen berechnen.',
      'Auflösung der EWB vergessen, wenn später doch gezahlt wird (367 an 545).',
    ],
    practicePath: '/ueben/themen/wertberichtigung',
    practiceLabel: 'Wertberichtigungen üben',
    accountNumbers: ['240', '241', '367', '368', '6951', '6952', '6953', '545', '480'],
  },
  {
    id: 'fremdwaehrung-bewertung',
    title: 'Fremdwährungsverbindlichkeiten',
    kicker: 'Jahresabschluss',
    merksatz:
      'Zugang zum Devisenkurs des Geschäftstags. Verbindlichkeiten folgen dem Höchstwertprinzip: der höhere Erfüllungsbetrag bleibt stehen. Nach § 256a HGB gilt bei Restlaufzeit ≤ 1 Jahr der Devisenkassamittelkurs am Bilanzstichtag, auch wenn der Euro-Betrag dadurch sinkt. Bei Restlaufzeit > 1 Jahr begrenzt das Anschaffungskostenprinzip unrealisierte Kursgewinne. Der Schulkontenrahmen kennt kein Devisenkonto — Kursverlust über 699, Kursgewinn über 543.',
    rules: [
      {
        kind: 'booking',
        title: 'Zugang auf Ziel',
        soll: '608 Aufwendungen für Handelswaren',
        haben: '44 Verbindlichkeiten a. LL.',
        note: 'Fremdwährungsbetrag × Zugangskurs. Dieser Euro-Wert ist der Ausgangsbuchwert der Verbindlichkeit.',
      },
      {
        kind: 'booking',
        title: 'Höchstwertprinzip bei Verbindlichkeiten',
        soll: 'Aufwand bei gestiegenem Erfüllungsbetrag',
        haben: 'Verbindlichkeit aufstocken',
        note: 'Schulden werden mit dem höheren von Zugangswert und Stichtagswert angesetzt. Ein gestiegener Kurs erhöht 44 und erzeugt Aufwand. Ein gefallener Kurs darf den Buchwert grundsätzlich nicht unter den Zugangswert senken — das wäre ein unrealisierter Gewinn.',
      },
      {
        kind: 'formula',
        title: '§ 256a HGB: Restlaufzeit ≤ 1 Jahr',
        numerator: 'Fremdwährungsbetrag × Devisenkassamittelkurs am Stichtag',
        denominator: '1',
        note: 'Bei Restlaufzeit von höchstens einem Jahr ist der Stichtagskurs maßgebend. Steigt der Euro-Gegenwert, wird aufgestockt. Sinkt er, wird die Verbindlichkeit auch unter den Zugangswert abgeschrieben; der Kursgewinn ist dann auszuweisen. Bei Restlaufzeit > 1 Jahr bleibt die Abwertung unter den Zugangswert in der Regel aus.',
      },
      {
        kind: 'booking',
        title: 'Kursverlust Stichtag (Restlaufzeit ≤ 1 Jahr)',
        soll: '699 Periodenfremde Aufwendungen',
        haben: '44 Verbindlichkeiten a. LL.',
        note: '§ 256a HGB: Stichtagskurs; höherer Erfüllungsbetrag = Kursverlust.',
      },
      {
        kind: 'booking',
        title: 'Zahlung mit Kursgewinn',
        soll: '44 Verbindlichkeiten a. LL.',
        haben: '280 Bank + 543 sonstige betriebliche Erträge',
        note: 'Zahlungsbetrag niedriger als Buchwert (realisierter Gewinn).',
      },
    ],
    example: {
      prompt:
        'Aufstockung 500,00 € bei steigendem USD-Kurs: 699 an 44.',
      entries: [
        {
          lines: [
            { accountNumber: '699', side: 'soll', amountCents: 50_000 },
            { accountNumber: '44', side: 'haben', amountCents: 50_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Niederstwertprinzip auf Verbindlichkeiten anwenden — hier gilt Höchstwert.',
      'Unrealisierte Kursgewinne bei Restlaufzeit über einem Jahr ausweisen, obwohl das Anschaffungskostenprinzip den Zugangswert als Untergrenze hält.',
      '§ 256a HGB übersehen: Bei Restlaufzeit ≤ 1 Jahr ist der Stichtagskurs auch dann anzusetzen, wenn der Euro-Betrag unter den Zugangswert fällt.',
      'Zugangskurs und Stichtagskurs vertauschen.',
    ],
    practicePath: '/ueben/themen/fremdwaehrung',
    practiceLabel: 'Fremdwährung üben',
    accountNumbers: ['608', '44', '699', '543', '280'],
  },
  {
    id: 'gob-bewertungsprinzipien',
    title: 'GoB und Bewertungsprinzipien',
    kicker: 'Jahresabschluss',
    merksatz:
      'Vorsicht, Realisation und Imparität steuern den Gewinnausweis. Anschaffungskosten nach § 255 HGB sind die Obergrenze der Zugangsbewertung. Niederstwert schützt das Vermögen, Höchstwert die Schulden. Abschreibung beginnt monatsgenau mit der Betriebsbereitschaft. Das Stichtagsprinzip fixiert den Blick auf den Abschlussstichtag; die Maßgeblichkeit verknüpft Handels- und Steuerbilanz.',
    rules: [
      {
        kind: 'formula',
        title: 'Anschaffungskosten (§ 255 Abs. 1 HGB)',
        numerator:
          'Anschaffungspreis − Minderungen + Anschaffungsnebenkosten + nachträgliche Anschaffungskosten',
        denominator: '1',
        note: 'Minderungen sind Rabatte, Boni und Skonti. Nebenkosten sind etwa Fracht, Montage und Grunderwerbsteuer, soweit sie den Gegenstand in einen betriebsbereiten Zustand versetzen. Versicherung, Kfz-Steuer und Betriebsstoffe gehören nicht zu den Anschaffungskosten; sie sind laufender Aufwand.',
      },
      {
        kind: 'formula',
        title: 'Monatsgenaue zeitanteilige AfA',
        numerator: 'Jahres-AfA × Nutzungsmonate im Anschaffungsjahr',
        denominator: '12',
        note: 'Abgeschrieben wird ab dem Monat der Betriebsbereitschaft, nicht erst ab dem Folgemonat und nicht erst ab Jahresbeginn. Beispiel: betriebsbereit im April, Jahres-AfA 12.000 € → 9/12 × 12.000 = 9.000 € im Zugangsjahr.',
      },
      {
        kind: 'booking',
        title: 'Vorsichts- und Imparitätsprinzip',
        soll: 'Verluste und Risiken früh erfassen',
        haben: 'Gewinne erst bei Realisation',
        note: 'Imparität: ungleiche Behandlung von Gewinn und Verlust.',
      },
      {
        kind: 'booking',
        title: 'Strenges Niederstwertprinzip (Umlaufvermögen)',
        soll: '653 Abschreibungen auf UV',
        haben: 'Vorrats- oder Forderungskonto',
        note: 'Im Umlaufvermögen ist auf den niedrigeren beizulegenden Wert abzuschreiben, auch wenn die Wertminderung voraussichtlich nicht dauerhaft ist (§ 253 Abs. 4 HGB).',
      },
      {
        kind: 'formula',
        title: 'Gemildertes Niederstwertprinzip (Anlagevermögen)',
        numerator: 'außerplanmäßige Abschreibung nur bei voraussichtlich dauernder Wertminderung',
        denominator: '1',
        note: 'Im Anlagevermögen darf bei vorübergehender Wertminderung der höhere Buchwert bleiben. Bei Finanzanlagen besteht nach § 253 Abs. 3 Satz 6 HGB ein Wahlrecht: Auch bei voraussichtlich nicht dauernder Wertminderung darf außerplanmäßig abgeschrieben werden. Sachanlagen haben dieses Wahlrecht nicht.',
      },
      {
        kind: 'booking',
        title: 'Höchstwert (Schulden)',
        soll: 'Aufwand (z. B. 699)',
        haben: 'Verbindlichkeit 44',
        note: 'Höherer Erfüllungsbetrag am Stichtag. Verbindlichkeiten werden nicht nach dem Niederstwert, sondern nach dem Höchstwert bewertet.',
      },
    ],
    example: {
      prompt:
        'Rohstoffe: Buchwert 14.200,00 €, Stichtagswert 13.450,00 €. Abschreibung 750,00 €:',
      entries: [
        {
          lines: [
            { accountNumber: '653', side: 'soll', amountCents: 75_000 },
            { accountNumber: '200', side: 'haben', amountCents: 75_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Versicherung, Kfz-Steuer oder Betriebsstoffe in die Anschaffungskosten nach § 255 HGB einrechnen.',
      'AfA erst ab dem Folgemonat oder nur mit einem vollen Jahresbetrag ansetzen, obwohl monatsgenau ab Betriebsbereitschaft zu rechnen ist.',
      'Strenges und gemildertes Niederstwertprinzip vertauschen oder das Wahlrecht nach § 253 Abs. 3 Satz 6 HGB auf Sachanlagen übertragen.',
      'Realisations- und Imparitätsprinzip vertauschen.',
      'Wertbegründende Ereignisse nach dem Stichtag in die Bewertung ziehen.',
      'Maßgeblichkeit mit „Steuerbilanz steuert immer die Handelsbilanz“ verwechseln.',
    ],
    practicePath: '/ueben/themen/bewertung-gob',
    practiceLabel: 'GoB üben',
    accountNumbers: ['653', '200', '44', '699', '300'],
  },
  {
    id: 'gewinnverwendung-ag',
    title: 'Gewinnverwendung der AG',
    kicker: 'Jahresabschluss',
    merksatz:
      'Nach § 150 AktG sind 5 % des Jahresüberschusses in die gesetzliche Rücklage einzustellen, bis 10 % des gezeichneten Kapitals erreicht sind. Danach folgen andere Gewinnrücklagen, Dividende und Gewinnvortrag — aus dem Bilanzgewinn.',
    rules: [
      {
        kind: 'formula',
        title: 'Einstellung gesetzliche Rücklage (§ 150 Abs. 2 AktG)',
        numerator:
          'min(5 % × (Jahresüberschuss − Verlustvortrag); Fehlbetrag bis 10 % des gezeichneten Kapitals)',
        denominator: '1',
        note:
          'Zur 10-%-Grenze zählen gesetzliche Rücklage und Kapitalrücklagen nach § 272 Abs. 2 Nr. 1–3 HGB. Konto 321.',
      },
      {
        kind: 'booking',
        title: 'Einstellung Rücklage',
        soll: '34 Jahresüberschuss',
        haben: '321 gesetzliche Rücklage bzw. 324 andere Gewinnrücklagen',
        note: 'Ergebnisverwendung vor Bilanzgewinn.',
      },
      {
        kind: 'booking',
        title: 'Dividende',
        soll: '335 Bilanzergebnis',
        haben: '489 sonstige Verbindlichkeiten',
        note: 'Beschluss der Hauptversammlung.',
      },
    ],
    example: {
      prompt:
        'Einstellung gesetzliche Rücklage 4.000,00 €: 34 an 321.',
      entries: [
        {
          lines: [
            { accountNumber: '34', side: 'soll', amountCents: 400_000 },
            { accountNumber: '321', side: 'haben', amountCents: 400_000 },
          ],
        },
      ],
    },
    pitfalls: [
      '5 % vom gezeichneten Kapital statt vom Jahresüberschuss rechnen.',
      'Dividende direkt gegen 34 buchen, obwohl der Bilanzgewinn auf 335 steht.',
      'Gesetzliche Rücklage über die 10-%-Grenze hinaus aufstocken.',
    ],
    practicePath: '/ueben/themen/ag-gewinnverwendung',
    practiceLabel: 'AG-Gewinnverwendung üben',
    accountNumbers: ['34', '321', '324', '335', '339', '489', '300'],
  },
  {
    id: 'jahresabschlussanalyse',
    title: 'Vertiefte Jahresabschlussanalyse',
    kicker: 'Auswertung',
    merksatz:
      'Die Strukturbilanz ordnet Vermögen und Kapital nach Fristigkeit. Anlagendeckung I und II prüfen die goldene Bilanzregel, die Umsatzrentabilität den Gewinn je Umsatzeuro. Cashflow, Intensitäten und Leverage ergänzen die Analyse. Für eine Ziel-Eigenkapitalquote zeigt D = EK / Zielquote − GK, wie viel zusätzliches Fremdkapital höchstens aufgenommen werden darf.',
    diagrams: ['ja-strukturbilanz'],
    rules: [
      {
        kind: 'formula',
        title: 'Strukturbilanz',
        numerator: 'langfristiges Vermögen und langfristiges Kapital',
        denominator: 'kurzfristiges Vermögen und kurzfristiges Kapital',
        note: 'Langfristig auf der Aktivseite: Anlagevermögen. Kurzfristig: Umlaufvermögen. Passivseite langfristig: Eigenkapital und langfristiges Fremdkapital. Kurzfristig: kurzfristige Verbindlichkeiten und kurzfristige Rückstellungen. Die Strukturbilanz macht sichtbar, ob langfristig gebundenes Vermögen auch langfristig finanziert ist.',
      },
      {
        kind: 'formula',
        title: 'Anlagendeckungsgrad I',
        numerator: 'Eigenkapital',
        denominator: 'Anlagevermögen',
        note: 'Anlagendeckung I = EK / AV × 100. Mindestens 100 % erfüllt die goldene Bilanzregel im engen Sinn: Das Anlagevermögen ist vollständig mit Eigenkapital finanziert.',
      },
      {
        kind: 'formula',
        title: 'Anlagendeckungsgrad II',
        numerator: 'Eigenkapital + langfristiges Fremdkapital',
        denominator: 'Anlagevermögen',
        note: 'Anlagendeckung II = (EK + langfristiges FK) / AV × 100. Mindestens 100 % erfüllt die goldene Bilanzregel im weiten Sinn: Langfristiges Vermögen ist langfristig finanziert.',
      },
      {
        kind: 'formula',
        title: 'Umsatzrentabilität',
        numerator: 'Jahresüberschuss',
        denominator: 'Umsatzerlöse',
        note: 'Umsatzrentabilität = Jahresüberschuss / Umsatzerlöse × 100. Sie zeigt, wie viel Gewinn von einem Euro Umsatz übrig bleibt.',
      },
      {
        kind: 'formula',
        title: 'Maximale zusätzliche Darlehensaufnahme',
        numerator: 'EK / Ziel-EK-Quote − Gesamtkapital',
        denominator: '1',
        note: 'D = EK / Zielquote − GK. Beispiel: EK 80.000 €, GK 200.000 €, Zielquote 30 % → D = 80.000 / 0,30 − 200.000 = 66.666,67 €. Das Eigenkapital bleibt unverändert; nur zusätzliches Fremdkapital senkt die Quote auf das Ziel.',
      },
      {
        kind: 'formula',
        title: 'Cashflow (indirekt)',
        numerator: 'Jahresüberschuss + Abschreibungen ± Δ langfristige Rückstellungen',
        denominator: '1',
        note: 'Nicht zahlungswirksame Aufwendungen werden addiert, Erträge subtrahiert.',
      },
      {
        kind: 'formula',
        title: 'Anlagenintensität',
        numerator: 'Anlagevermögen',
        denominator: 'Gesamtkapital (Bilanzsumme)',
        note: 'Anlagenintensität = AV / Bilanzsumme × 100. Umlaufintensität analog mit UV.',
      },
      {
        kind: 'formula',
        title: 'Leverage-Effekt',
        numerator: 'Gesamtkapitalrentabilität vs. Fremdkapitalzinssatz',
        denominator: 'Eigenkapitalrentabilität',
        note: 'GKR > i → positiver Leverage (EKR wird verstärkt). GKR < i → negativer Leverage.',
      },
    ],
    example: {
      prompt:
        'Mini-Fall: Jahresüberschuss 42.000,00 € landet zunächst auf dem Eigenkapital. Vereinfachte Erfolgswirkung über Bank und Eigenkapital (Einlage-/Erfolgsanalogon 42.000,00 €):',
      entries: [
        {
          lines: [
            { accountNumber: '280', side: 'soll', amountCents: 4_200_000 },
            { accountNumber: '300', side: 'haben', amountCents: 4_200_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Anlagendeckung I und II vertauschen: I nimmt nur Eigenkapital, II nimmt Eigenkapital plus langfristiges Fremdkapital.',
      'In der Strukturbilanz kurzfristige Verbindlichkeiten zum langfristigen Kapital zählen.',
      'Bei der maximalen Darlehensaufnahme die Zielquote als Prozentzahl statt als Dezimalzahl einsetzen oder das bestehende Gesamtkapital nicht abziehen.',
      'Cashflow mit Jahresüberschuss gleichsetzen und Abschreibungen vergessen.',
      'Anlagen- und Umlaufintensität nicht zu 100 % ergänzen.',
      'Leverage nur am Verschuldungsgrad festmachen, ohne GKR und Zinssatz zu vergleichen.',
    ],
    practicePath: '/ueben/kennzahlen',
    practiceLabel: 'Analyse-Kennzahlen üben',
    accountNumbers: ['300', '071', '221', '280', '650', '39', '751'],
  },
  {
    id: 'klr-grundlagen',
    title: 'Grundlagen der Kosten- und Leistungsrechnung',
    kicker: 'KLR · B 1',
    merksatz:
      'Rechnungskreis I erfasst Aufwand und Ertrag in der Finanzbuchhaltung. Rechnungskreis II filtert daraus die betrieblichen Kosten und Leistungen. Die vier Begriffspaare trennen Zahlungsstrom, Geldvermögen, Periodenerfolg und betrieblichen Werteverzehr.',
    rules: [
      {
        kind: 'formula',
        title: 'Rechnungskreis I (Finanzbuchhaltung)',
        numerator: 'Erträge − Aufwendungen',
        denominator: '1',
        note: 'Ergebnis von Kreis I ist der Unternehmenserfolg der Periode, inklusive neutraler Posten. Konten wie 501, 600, 650 und 751 gehören hierher.',
      },
      {
        kind: 'formula',
        title: 'Rechnungskreis II (KLR)',
        numerator: 'Leistungen − Kosten',
        denominator: '1',
        note: 'Ergebnis von Kreis II ist das Betriebsergebnis. Nur der betrieblich veranlasste, ordentliche und periodengerechte Werteverzehr zählt als Kosten.',
      },
      {
        kind: 'formula',
        title: 'Auszahlung, Ausgabe, Aufwand, Kosten',
        numerator: 'Auszahlung → Ausgabe → Aufwand → Kosten',
        denominator: '1',
        note: 'Auszahlung mindert liquide Mittel (280/282). Ausgabe mindert das Geldvermögen (auch Zielkauf auf 44). Aufwand mindert das Reinvermögen in der Periode. Kosten sind betrieblicher, ordentlicher, periodengerechter Werteverzehr.',
      },
      {
        kind: 'formula',
        title: 'Einzahlung, Einnahme, Ertrag, Leistung',
        numerator: 'Einzahlung → Einnahme → Ertrag → Leistung',
        denominator: '1',
        note: 'Einzahlung erhöht liquide Mittel. Einnahme erhöht das Geldvermögen (auch Zielverkauf auf 240). Ertrag erhöht das Reinvermögen. Leistung ist der betrieblich erstellte Wertzuwachs der Periode.',
      },
    ],
    example: {
      prompt:
        'Rohstoffeinkauf 1.200,00 € netto zuzüglich 19 % Vorsteuer auf Ziel. In Kreis I entsteht Aufwand auf 600; in Kreis II wird derselbe Nettobetrag als Fertigungsmaterial zu Kosten. Buchung in der Finanzbuchhaltung:',
      entries: [
        {
          title: 'Zieleinkauf Fertigungsmaterial: 600 und 260 an 44',
          lines: [
            { accountNumber: '600', side: 'soll', amountCents: 120_000 },
            { accountNumber: '260', side: 'soll', amountCents: 22_800 },
            { accountNumber: '44', side: 'haben', amountCents: 142_800 },
          ],
        },
      ],
    },
    pitfalls: [
      'Auszahlung und Aufwand gleichsetzen. Der Zieleinkauf auf 44 ist Ausgabe und Aufwand, aber noch keine Auszahlung.',
      'Jeden Aufwand als Kosten übernehmen. Spenden, periodenfremde Nachzahlungen oder betriebsfremde Verluste bleiben im neutralen Ergebnis.',
      'Die Vorsteuer 260 als Kosten ansetzen. Kosten entstehen aus dem Nettoaufwand auf 600, die Vorsteuer ist ein durchlaufender Steuerposten.',
    ],
    practicePath: '/ueben/themen/klr-grundlagen',
    practiceLabel: 'KLR-Grundlagen üben',
    accountNumbers: ['600', '260', '44', '240', '280', '282', '501'],
  },
  {
    id: 'klr-abgrenzung',
    title: 'Abgrenzungsrechnung und Ergebnistabelle',
    kicker: 'KLR · B 2',
    merksatz:
      'Die Ergebnistabelle trennt Unternehmens-, neutrales und Betriebsergebnis. Neutrale Aufwendungen und Erträge bleiben in der Finanzbuchhaltung. Anderskosten ersetzen Aufwand durch kalkulatorische Kosten, Zusatzkosten kommen ohne Aufwand hinzu. Betriebsergebnis = Leistungen − Kosten.',
    rules: [
      {
        kind: 'formula',
        title: 'Betriebsergebnis',
        numerator: 'Leistungen − Kosten',
        denominator: '1',
        note: 'Leistungen umfassen Umsatzerlöse und bewertete Bestandsmehrungen. Kosten umfassen Zweckaufwand plus Anders- und Zusatzkosten. Beispiel: 48.000 − 41.500 = 6.500 € Betriebsergebnis.',
      },
      {
        kind: 'formula',
        title: 'Unternehmensergebnis aus der Ergebnistabelle',
        numerator: 'Betriebsergebnis + neutrales Ergebnis',
        denominator: '1',
        note: 'Neutrales Ergebnis = neutrale Erträge − neutrale Aufwendungen. Die Summe muss dem Unternehmenserfolg aus Kreis I entsprechen.',
      },
      {
        kind: 'formula',
        title: 'Anderskosten',
        numerator: 'kalkulatorische Kosten − entsprechender Aufwand',
        denominator: '1',
        note: 'Gleicher Sachverhalt, anderer Betrag: bilanzielle AfA auf 650 gegen kalkulatorische AfA, Zinsaufwand 751 gegen kalkulatorische Zinsen. In der Tabelle steht der Aufwand links, die kalkulatorischen Kosten rechts.',
      },
      {
        kind: 'formula',
        title: 'Zusatzkosten',
        numerator: 'kalkulatorische Kosten ohne Aufwand',
        denominator: '1',
        note: 'Typisch: kalkulatorischer Unternehmerlohn, Eigenkapitalzinsen, Miete für eigene Räume. Links in der Aufwandsspalte steht 0, rechts der volle kalkulatorische Betrag.',
      },
    ],
    example: {
      prompt:
        'Bilanzielle Abschreibung der Maschine 2.400,00 €. In Kreis I ist das Aufwand 650. In der Abgrenzung kann die kalkulatorische AfA als Anderskosten abweichen. Buchung der bilanziellen AfA:',
      entries: [
        {
          title: 'Bilanzielle AfA: 650 an 071',
          lines: [
            { accountNumber: '650', side: 'soll', amountCents: 240_000 },
            { accountNumber: '071', side: 'haben', amountCents: 240_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Neutrale Aufwendungen in die Kostenspalte der Ergebnistabelle übernehmen. Sie gehören ins neutrale Ergebnis, nicht zu den Kosten.',
      'Anderskosten zusätzlich zum Aufwand addieren. Der Aufwand wird durch den kalkulatorischen Betrag ersetzt, nicht verdoppelt.',
      'Zusatzkosten in der Finanzbuchhaltung suchen. Unternehmerlohn und Eigenkapitalzinsen haben dort oft kein Aufwandskonto.',
    ],
    practicePath: '/ueben/themen/klr-abgrenzung',
    practiceLabel: 'Abgrenzungsrechnung üben',
    accountNumbers: ['650', '071', '751', '501'],
  },
  {
    id: 'klr-kostenanalyse',
    title: 'Kostenanalyse, Break-even und Preisuntergrenzen',
    kicker: 'KLR · B 3',
    merksatz:
      'Die lineare Gesamtkostenfunktion lautet K(x) = Kf + kv · x. Die Break-even-Menge ist Fixkosten geteilt durch den Stückdeckungsbeitrag; dort liegt die Gewinn- bzw. Nutzenschwelle. Das Betriebsoptimum liegt bei den minimalen Stückkosten, das Gewinnmaximum bei der gewinnstärksten Menge. Der Sicherheitsabstand misst, wie weit die Ist-Menge über der Schwelle liegt.',
    diagrams: ['klr-break-even'],
    rules: [
      {
        kind: 'formula',
        title: 'Gesamtkostenfunktion',
        numerator: 'Kf + kv · x',
        denominator: '1',
        note: 'K(x) = Kf + kv · x. Fixkosten Kf bleiben in der Periode konstant, variable Stückkosten kv fallen je Leistungseinheit an. Stückkosten k(x) = K(x) / x = kf + kv.',
      },
      {
        kind: 'formula',
        title: 'Break-even-Menge (Gewinnschwelle)',
        numerator: 'Fixkosten Kf',
        denominator: 'Stückdeckungsbeitrag (p − kv)',
        note: 'xBEP = Kf / Stückdeckungsbeitrag = Kf / (p − kv). An der Gewinnschwelle ist der Gewinn null: Die Deckungsbeiträge tragen genau die Fixkosten. Dieselbe Menge heißt auch Nutzenschwelle, weil darunter ein Verlust und darüber ein Nutzen entsteht. Beispiel: Kf 24.000 €, p 40 €, kv 25 € → Stück-DB 15 € → xBEP = 24.000 / 15 = 1.600 Stück.',
      },
      {
        kind: 'formula',
        title: 'Betriebsoptimum und Gewinnmaximum',
        numerator: 'Betriebsoptimum: minimale Stückkosten k(x)',
        denominator: 'Gewinnmaximum: höchster Periodengewinn G(x)',
        note: 'Das Betriebsoptimum ist die Menge mit den niedrigsten Stückkosten; dort arbeitet der Betrieb am wirtschaftlichsten je Einheit. Das Gewinnmaximum ist die Menge mit dem höchsten Gewinn. Bei linearen Kosten und konstantem Preis fallen beide Größen nicht automatisch zusammen: Sinkende Stückkosten allein bedeuten noch nicht den höchsten Gewinn.',
      },
      {
        kind: 'formula',
        title: 'Sicherheitsabstand',
        numerator: 'Ist-Menge − Break-even-Menge',
        denominator: 'Ist-Menge',
        note: 'Absoluter Sicherheitsabstand = xIst − xBEP. Relativ: (xIst − xBEP) / xIst × 100. Beispiel: xIst 2.000, xBEP 1.600 → 400 Stück bzw. 20 %. Je größer der Abstand, desto stärker darf die Menge sinken, bevor die Gewinnzone verlassen wird.',
      },
      {
        kind: 'formula',
        title: 'Kurzfristige Preisuntergrenze',
        numerator: 'variable Stückkosten kv',
        denominator: '1',
        note: 'Kurzfristige PUG = kv. Solange p > kv, liefert jede zusätzliche Einheit einen positiven Deckungsbeitrag zu den bereits angefallenen Fixkosten.',
      },
      {
        kind: 'formula',
        title: 'Langfristige Preisuntergrenze',
        numerator: 'volle Stückkosten k',
        denominator: '1',
        note: 'Langfristige PUG = k = K(x) / x. Dauerhaft muss der Preis Fix- und Stückkosten decken, sonst arbeitet das Unternehmen unter Selbstkosten.',
      },
      {
        kind: 'formula',
        title: 'Beschäftigungsgrad',
        numerator: 'Ist-Beschäftigung',
        denominator: 'Plan- bzw. Kapazitätsbeschäftigung',
        note: 'Beschäftigungsgrad = Istmenge / Planmenge × 100. Beispiel: 1.600 / 2.000 × 100 = 80 %.',
      },
    ],
    example: {
      prompt:
        'Hallenmiete 1.200,00 € per Bank. In der Kostenanalyse ist die Miete ein fixer Kostenblock Kf, unabhängig von der Ausbringungsmenge. Buchung in der Finanzbuchhaltung:',
      entries: [
        {
          title: 'Mietzahlung: 670 an 280',
          lines: [
            { accountNumber: '670', side: 'soll', amountCents: 120_000 },
            { accountNumber: '280', side: 'haben', amountCents: 120_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Break-even mit Kf / p rechnen und den Stückdeckungsbeitrag p − kv vergessen.',
      'Betriebsoptimum (minimale Stückkosten) mit dem Gewinnmaximum gleichsetzen.',
      'Den Sicherheitsabstand als Menge unter der Gewinnschwelle lesen statt als Abstand darüber.',
      'Kurzfristige und langfristige Preisuntergrenze vertauschen. Kurzfristig reicht kv, langfristig braucht es die vollen Stückkosten k.',
      'Sprungfixe Kosten wie durchgehend variabel behandeln. Innerhalb einer Stufe bleiben sie fix, erst die nächste Kapazitätsstufe hebt Kf an.',
    ],
    practicePath: '/ueben/themen/klr-kostenanalyse',
    practiceLabel: 'Kostenanalyse üben',
    accountNumbers: ['670', '280', '600'],
  },
  {
    id: 'klr-kostenarten-stellen',
    title: 'Kostenarten, Kostenstellen und BAB',
    kicker: 'KLR · B 4–5',
    merksatz:
      'Einzelkosten lassen sich einem Kostenträger direkt zurechnen, Gemeinkosten laufen über Kostenstellen und BAB-Zuschläge. MGK% = MGK / FM × 100. Herstellkosten der Erzeugung und des Umsatzes unterscheiden sich um die Bestandsänderung. Über- oder Unterdeckung = Ist − Normal.',
    rules: [
      {
        kind: 'formula',
        title: 'Materialgemeinkostenzuschlag',
        numerator: 'Materialgemeinkosten MGK',
        denominator: 'Fertigungsmaterial FM',
        note: 'MGK% = MGK / FM × 100. Beispiel: MGK 6.000 €, FM 40.000 € → 15 %. Analog FGK% = FGK / Fertigungslöhne × 100.',
      },
      {
        kind: 'formula',
        title: 'Herstellkosten der Erzeugung',
        numerator: 'Materialkosten + Fertigungskosten + Sondereinzelkosten der Fertigung',
        denominator: '1',
        note: 'HKE bewertet die in der Periode erzeugte Menge, unabhängig davon, ob sie schon verkauft ist. Materialkosten = FM + MGK, Fertigungskosten = FL + FGK.',
      },
      {
        kind: 'formula',
        title: 'Herstellkosten des Umsatzes',
        numerator: 'HKE − Bestandsmehrung + Bestandsminderung',
        denominator: '1',
        note: 'HKU bezieht sich auf die verkaufte Menge. Lageraufbau senkt HKU gegenüber HKE, Lagerabbau erhöht HKU. Ohne Bestandsänderung gilt HKE = HKU.',
      },
      {
        kind: 'formula',
        title: 'Über- und Unterdeckung',
        numerator: 'Istkosten − Normalkosten',
        denominator: '1',
        note: 'Über-/Unterdeckung = Ist − Normal. Positives Ergebnis: Unterdeckung, die Stelle hat mehr verbraucht als verrechnet. Negatives Ergebnis: Überdeckung.',
      },
    ],
    example: {
      prompt:
        'Bareinkauf Fertigungsmaterial 2.000,00 € netto zuzüglich 19 % Vorsteuer. FM ist Einzelkosten und geht mit dem Nettobetrag in den BAB; die Vorsteuer bleibt außen vor. Buchung:',
      entries: [
        {
          title: 'Bareinkauf Fertigungsmaterial: 600 und 260 an 280',
          lines: [
            { accountNumber: '600', side: 'soll', amountCents: 200_000 },
            { accountNumber: '260', side: 'soll', amountCents: 38_000 },
            { accountNumber: '280', side: 'haben', amountCents: 238_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'MGK% mit FM im Zähler und MGK im Nenner bilden. Der Zuschlag teilt Gemeinkosten durch die Zuschlagsgrundlage.',
      'HKE und HKU gleichsetzen, obwohl sich der Lagerbestand an unfertigen oder fertigen Erzeugnissen geändert hat.',
      'Bei Ist − Normal das Vorzeichen falsch lesen. Ist über Normal bedeutet Unterdeckung, nicht Überdeckung.',
    ],
    practicePath: '/ueben/themen/klr-kostenarten-stellen',
    practiceLabel: 'Kostenarten und BAB üben',
    accountNumbers: ['600', '260', '280', '650'],
  },
  {
    id: 'klr-vollkosten',
    title: 'Vollkostenkalkulation',
    kicker: 'KLR · B 6.1',
    merksatz:
      'Die Zuschlagskalkulation baut vom Fertigungsmaterial über Herstell- und Selbstkosten bis zum Listenpreis. Maschinenintensive Fertigung rechnet den Maschinenstundensatz plus Rest-FGK-Zuschlag. Herstellkosten des Umsatzes berücksichtigen Bestandsveränderungen. Skonto, Provision und Rabatt werden im Hundert vom jeweils höheren Preis gerechnet.',
    rules: [
      {
        kind: 'formula',
        title: 'Maschinenstundensatz',
        numerator: 'maschinenabhängige Fertigungsgemeinkosten',
        denominator: 'Maschinenlaufstunden',
        note: 'Maschinenstundensatz = maschinenabhängige FGK / Maschinenlaufstunden. Die maschinenabhängigen Kosten (AfA, Energie, Instandhaltung der Maschine) werden über die Laufzeit verrechnet. Die übrigen Fertigungsgemeinkosten bleiben Rest-FGK und erhalten einen eigenen Zuschlag, oft auf die Fertigungslöhne oder die Restfertigungszeit.',
      },
      {
        kind: 'formula',
        title: 'Restfertigungsgemeinkosten-Zuschlag',
        numerator: 'Rest-FGK',
        denominator: 'Zuschlagsgrundlage der Restfertigung (z. B. FL)',
        note: 'Rest-FGK-Zuschlag % = Rest-FGK / Zuschlagsgrundlage × 100. Fertigungskosten = FL + Maschinenkosten (Stunden × Satz) + Rest-FGK + SEKF. So werden maschinenabhängige und lohnabhängige Gemeinkosten getrennt verrechnet.',
      },
      {
        kind: 'formula',
        title: 'Vollständiges BW-Kalkulationsschema vorwärts',
        numerator:
          'FM + MGK = Materialkosten; FL + FGK + SEKF = Fertigungskosten; Material- + Fertigungskosten = Herstellkosten der Erzeugung',
        denominator: '1',
        note: 'Weiter: Herstellkosten der Erzeugung − Bestandsmehrung + Bestandsminderung = Herstellkosten des Umsatzes. HKU + Verwaltungsgemeinkosten + Vertriebsgemeinkosten + SEKV = Selbstkosten. Selbstkosten + Gewinnzuschlag = Barverkaufspreis. Danach Skonto, Provision und Rabatt bis zum Listenverkaufspreis. SEKF und SEKV werden dem Träger direkt zugerechnet und nicht in die Gemeinkostenzuschläge gemischt.',
      },
      {
        kind: 'formula',
        title: 'Herstellkosten des Umsatzes inkl. Bestandsveränderung',
        numerator: 'Herstellkosten der Erzeugung − Bestandsmehrung + Bestandsminderung',
        denominator: '1',
        note: 'HKU bezieht sich auf die verkaufte Menge. Lageraufbau an unfertigen oder fertigen Erzeugnissen senkt HKU gegenüber HKE, Lagerabbau erhöht HKU. Ohne Bestandsänderung gilt HKE = HKU.',
      },
      {
        kind: 'formula',
        title: 'Kundenskonto im Hundert',
        numerator: 'Barverkaufspreis × 100',
        denominator: '100 − Skontosatz',
        note: 'Bei 2 % Skonto ist der Barverkaufspreis 98 % des Zielverkaufspreises. Zielverkaufspreis = Barverkaufspreis × 100 / 98. Beispiel: 9.800 × 100 / 98 = 10.000 €.',
      },
      {
        kind: 'formula',
        title: 'Vertreterprovision im Hundert',
        numerator: 'Zielverkaufspreis × 100',
        denominator: '100 − Provisionssatz',
        note: 'Die Provision sitzt im höheren Nettoverkaufspreis. Bei 5 % gilt Nettoverkaufspreis = Zielverkaufspreis × 100 / 95.',
      },
      {
        kind: 'formula',
        title: 'Kundenrabatt im Hundert',
        numerator: 'Preis nach Provision × 100',
        denominator: '100 − Rabattsatz',
        note: 'Der Rabatt wird vom Listenverkaufspreis gerechnet. Bei 10 % gilt Listenverkaufspreis = Nettoverkaufspreis × 100 / 90. Rückwärts läuft dieselbe Kette in umgekehrter Richtung.',
      },
    ],
    example: {
      prompt:
        'Zielverkauf 1.000,00 € netto zuzüglich 19 % Umsatzsteuer. Der Nettoerlös auf 501 ist die Leistung, aus der die Vollkostenkalkulation den Listenpreis ableitet. Buchung des Zielverkaufs:',
      entries: [
        {
          title: 'Zielverkauf: 240 an 501 und 480',
          lines: [
            { accountNumber: '240', side: 'soll', amountCents: 119_000 },
            { accountNumber: '501', side: 'haben', amountCents: 100_000 },
            { accountNumber: '480', side: 'haben', amountCents: 19_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Skonto, Provision oder Rabatt vom niedrigeren Preis aufschlagen statt im Hundert vom höheren Preis herunterzurechnen.',
      'Sondereinzelkosten der Fertigung oder des Vertriebs in die Gemeinkostenzuschläge mischen. SEKF und SEKV werden dem Träger direkt zugerechnet.',
      'Maschinenstundensatz auf die gesamte FGK statt nur auf die maschinenabhängigen FGK beziehen und den Rest-FGK-Zuschlag vergessen.',
      'Herstellkosten der Erzeugung und des Umsatzes gleichsetzen, obwohl sich der Bestand an unfertigen oder fertigen Erzeugnissen geändert hat.',
      'Vor- und Nachkalkulation vertauschen. Vorkalkulation plant mit Normalzuschlägen, Nachkalkulation prüft mit Istwerten.',
    ],
    practicePath: '/ueben/themen/klr-vollkosten',
    practiceLabel: 'Vollkostenkalkulation üben',
    accountNumbers: ['240', '501', '480', '600', '6003'],
  },
  {
    id: 'klr-deckungsbeitrag',
    title: 'Deckungsbeitragsrechnung',
    kicker: 'KLR · B 6.2',
    merksatz:
      'Der Stückdeckungsbeitrag ist db = p − kv. Am Engpass zählt der relative Deckungsbeitrag: Stück-DB geteilt durch die Engpasseinheit. Mindestmengen kommen zuerst, danach die Rangfolge nach relativem DB. Kurzfristige Preisuntergrenze sind die variablen Stückkosten, langfristige die Selbstkosten. Zusatzaufträge und Make-or-Buy folgen eigenen Prüfregeln.',
    diagrams: ['klr-relativer-db'],
    rules: [
      {
        kind: 'formula',
        title: 'Stückdeckungsbeitrag',
        numerator: 'p − kv',
        denominator: '1',
        note: 'db = p − kv. Der Gesamtdeckungsbeitrag ist DB = db · x bzw. Umsatz − variable Kosten. Beispiel: p 40 €, kv 25 € → db = 15 €.',
      },
      {
        kind: 'formula',
        title: 'Relativer Deckungsbeitrag',
        numerator: 'Stückdeckungsbeitrag db',
        denominator: 'Engpasseinheit je Stück',
        note: 'Relativer DB = Stück-DB ÷ Engpasseinheit, etwa Maschinenminuten oder Kilogramm. Beispiel: db 18 €, 3 Engpassminuten → 6 € je Minute. Am Engpass zählt dieser Wert, nicht der absolute Stück-DB.',
      },
      {
        kind: 'formula',
        title: 'Rangfolge am Engpass',
        numerator: 'zuerst Mindestmengen, danach absteigend nach relativem DB',
        denominator: '1',
        note: 'Vertraglich oder technisch geforderte Mindestmengen werden zuerst eingeplant und verbrauchen Engpasskapazität. Die Restkapazität geht an die Produkte mit dem höchsten relativen Deckungsbeitrag, bis der Engpass erschöpft ist.',
      },
      {
        kind: 'formula',
        title: 'Kurzfristige und langfristige Preisuntergrenze',
        numerator: 'kurzfristig: variable Stückkosten kv',
        denominator: 'langfristig: Selbstkosten',
        note: 'Kurzfristige PUG = var. Stückkosten. Langfristige PUG = Selbstkosten. Kurzfristig darf ein Preis über kv noch Fixkosten mittragen; dauerhaft muss der Preis die vollen Selbstkosten decken.',
      },
      {
        kind: 'formula',
        title: 'Zusatzauftrag prüfen',
        numerator: 'Preis des Zusatzauftrags − kv',
        denominator: '1',
        note: 'Drei Prüfungen: (1) freie Kapazität vorhanden, (2) positiver Deckungsbeitrag, (3) Folgewirkungen wie Preisverfall beim Stammgeschäft, Kapazitätsbindung oder verärgerte Stammkunden. Nur wenn Kapazität frei ist, db > 0 und die Folgewirkungen tragbar sind, lohnt der Zusatzauftrag. Fixkosten fallen ohnehin an.',
      },
      {
        kind: 'formula',
        title: 'Make-or-Buy: kritische Menge',
        numerator: 'Fixkosten der Eigenfertigung',
        denominator: 'Bezugspreis − variable Stückkosten der Eigenfertigung',
        note: 'x_krit = Fixkosten Eigenfertigung / (Bezugspreis − var. Stückkosten). Unterhalb der kritischen Menge ist Fremdbezug günstiger, oberhalb die Eigenfertigung, sofern der Bezugspreis über den variablen Stückkosten liegt.',
      },
    ],
    example: {
      prompt:
        'Bareinkauf Fertigungsmaterial 800,00 € netto zuzüglich 19 % Vorsteuer. Der Nettobetrag gehört zu den variablen Kosten kv und mindert damit den Deckungsbeitrag. Buchung:',
      entries: [
        {
          title: 'Variables Fertigungsmaterial: 600 und 260 an 280',
          lines: [
            { accountNumber: '600', side: 'soll', amountCents: 80_000 },
            { accountNumber: '260', side: 'soll', amountCents: 15_200 },
            { accountNumber: '280', side: 'haben', amountCents: 95_200 },
          ],
        },
      ],
    },
    pitfalls: [
      'Produkte am Engpass nach dem höchsten Stückdeckungsbeitrag reihen statt nach relativem DB je Engpasseinheit.',
      'Mindestmengen in der Engpassplanung übergehen und sofort nach relativem DB sortieren.',
      'Kurzfristige Preisuntergrenze (variable Stückkosten) mit der langfristigen (Selbstkosten) vertauschen.',
      'Beim Zusatzauftrag mit freien Kapazitäten die Fixkosten anteilig abziehen oder Folgewirkungen auf das Stammgeschäft ignorieren.',
      'Make-or-Buy nur über kv vergleichen und die Fixkosten der Eigenfertigung in der kritischen Menge vergessen.',
    ],
    practicePath: '/ueben/themen/klr-deckungsbeitrag',
    practiceLabel: 'Deckungsbeitragsrechnung üben',
    accountNumbers: ['600', '260', '280', '501'],
  },
  {
    id: 'inv-statisch',
    title: 'Statische Investitionsrechnung',
    kicker: 'Investition · D 1–D 3',
    merksatz:
      'Statische Verfahren vergleichen Durchschnittswerte einer Periode ohne Zeitwert des Geldes. Kalkulatorische AfA = (AK − Restwert) / n, kalkulatorische Zinsen = (AK + Restwert) / 2 × i. Die kritische Menge setzt Fixkostenunterschied und Unterschied der variablen Stückkosten ins Verhältnis. Die Amortisationszeit nach der Durchschnittsmethode nutzt (AK − Restwert) im Zähler.',
    diagrams: ['inv-kritische-menge'],
    rules: [
      {
        kind: 'formula',
        title: 'Kalkulatorische Abschreibung',
        numerator: 'AK − Restwert',
        denominator: 'n',
        note: 'kalk. AfA = (AK − Restwert) / n. Lineare Verteilung des abnutzbaren Betrags über die Nutzungsdauer. Beispiel: AK 96.000 €, Restwert 6.000 €, n = 6 → AfA 15.000 €.',
      },
      {
        kind: 'formula',
        title: 'Kalkulatorische Zinsen (Durchschnitt)',
        numerator: '(AK + Restwert) / 2 × i',
        denominator: '1',
        note: 'kalk. Zinsen = (AK + Restwert) / 2 × i. Durchschnittlich gebundenes Kapital mal Kalkulationszinssatz. Beispiel: AK 96.000 €, Restwert 6.000 €, i = 10 % → (102.000 / 2) × 0,10 = 5.100 €.',
      },
      {
        kind: 'formula',
        title: 'Kritische Menge',
        numerator: 'Δ Fixkosten',
        denominator: 'Δ variable Stückkosten',
        note: 'kritische Menge = ΔFixkosten / Δvar. Stückkosten. Menge, bei der zwei Anlagen dieselben Gesamtkosten haben. Darunter die Alternative mit niedrigeren Fixkosten, darüber die mit niedrigeren variablen Stückkosten.',
      },
      {
        kind: 'formula',
        title: 'Amortisation (Durchschnittsmethode)',
        numerator: 'AK − Restwert',
        denominator: 'Gewinn + AfA',
        note: 'Amortisationszeit = (AK − Restwert) / (Gewinn + AfA). Der Restwert fließt am Ende zurück und mindert deshalb den zu verdienenden Kapitaleinsatz. Die Kumulationsmethode addiert die tatsächlichen Periodenrückflüsse, bis der Kapitaleinsatz gedeckt ist.',
      },
    ],
    example: {
      prompt:
        'Kauf einer Maschine 48.000,00 € netto zuzüglich 19 % Vorsteuer auf Ziel. Aktivierung auf 071 Maschinen:',
      entries: [
        {
          title: 'Maschinenkauf auf Ziel',
          lines: [
            { accountNumber: '071', side: 'soll', amountCents: 4_800_000 },
            { accountNumber: '260', side: 'soll', amountCents: 912_000 },
            { accountNumber: '44', side: 'haben', amountCents: 5_712_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Restwert in der AfA-Formel vergessen oder bei den Zinsen weglassen.',
      'In der Amortisationszeit den Restwert im Zähler weglassen und nur AK durch (Gewinn + AfA) teilen.',
      'Statische und dynamische Verfahren verwechseln: Kostenvergleich diskontiert nicht.',
      'Bei der kritischen Menge Zähler und Nenner vertauschen (Fix- vs. variable Kosten).',
    ],
    practicePath: '/ueben/themen/inv-statisch',
    practiceLabel: 'Statische Investition üben',
    accountNumbers: ['071', '260', '44', '280'],
  },
  {
    id: 'inv-kapitalwert',
    title: 'Kapitalwertmethode',
    kicker: 'Investition · D 4',
    merksatz:
      'Der Kapitalwert C₀ diskontiert alle Einzahlungsüberschüsse auf t = 0 und zieht I₀ ab. Bei konstanten Rückflüssen hilft der Rentenbarwertfaktor. Restwert oder Liquidationserlös wird separat mit (1 + i)^−n abgezinst. C₀ > 0 heißt: Kapitalrückfluss, Kalkulationsverzinsung i und ein Überschuss sind verdient.',
    rules: [
      {
        kind: 'formula',
        title: 'Kapitalwert',
        numerator: '−I₀ + Σ (Eₜ − Aₜ) / (1 + i)^t + Restwert / (1 + i)^n',
        denominator: '1',
        note: 'Perioden t = 1…n. Laufende Rückflüsse und der Restwert bzw. Liquidationserlös werden getrennt behandelt. Fehlt ein Restwert, gilt Lₙ = 0.',
      },
      {
        kind: 'formula',
        title: 'Rentenbarwertfaktor bei konstanten Rückflüssen',
        numerator: '(1 + i)^n − 1',
        denominator: 'i · (1 + i)^n',
        note: 'RBF = [(1 + i)^n − 1] / [i · (1 + i)^n]. Bei gleich hohen jährlichen Rückflüssen R gilt Barwert der Rente = R × RBF. Der Faktor ersetzt die Summe der einzelnen Abzinsungen.',
      },
      {
        kind: 'formula',
        title: 'Restwert / Liquidationserlös separat abzinsen',
        numerator: 'Restwert bzw. Liquidationserlös',
        denominator: '(1 + i)^n',
        note: 'Der Restwert fällt einmalig am Ende der Nutzungsdauer an und wird mit dem Abzinsungsfaktor (1 + i)^−n auf t = 0 gebracht. Er gehört nicht in die Rente der laufenden Rückflüsse, außer die Aufgabe addiert ihn ausdrücklich zum letzten Rückfluss.',
      },
      {
        kind: 'formula',
        title: 'Entscheidungsregel und Interpretation',
        numerator: 'C₀',
        denominator: '≥ 0',
        note: 'C₀ > 0: Die Investition bringt den Kapitaleinsatz zurück, verzinst ihn zum Kalkulationszinssatz i und liefert zusätzlich einen Überschuss in Höhe des Kapitalwerts. C₀ = 0: Rückfluss und Verzinsung i sind genau erreicht. C₀ < 0: Die Mindestanforderung i wird verfehlt. Bei Alternativen gewinnt der höhere Kapitalwert.',
      },
      {
        kind: 'formula',
        title: 'Wirkung von i',
        numerator: 'höherer Kalkulationszinssatz',
        denominator: 'niedrigerer Barwert künftiger CF',
        note: 'i spiegelt Mindestverzinsung bzw. Opportunitätskosten wider.',
      },
    ],
    example: {
      prompt:
        'Barzahlung einer Investition 10.000,00 € (ohne USt) vom Bankkonto auf 071:',
      entries: [
        {
          title: 'Investitionsauszahlung I₀',
          lines: [
            { accountNumber: '071', side: 'soll', amountCents: 1_000_000 },
            { accountNumber: '280', side: 'haben', amountCents: 1_000_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'I₀ nicht in t = 0 ansetzen oder doppelt als Ausgabe in t = 1 zählen.',
      'Restwert in die konstante Rente mischen statt ihn separat mit (1 + i)^−n abzuzinsen.',
      'Liquidationserlös vergessen oder undiskontiert addieren.',
      'C₀ > 0 nur als „Gewinn“ lesen und vergessen, dass darin schon Kapitalrückfluss und die Verzinsung i stecken.',
      'Auf zu wenige Nachkommastellen runden und Alternativen falsch vergleichen.',
    ],
    practicePath: '/ueben/themen/inv-kapitalwert',
    practiceLabel: 'Kapitalwertmethode üben',
    accountNumbers: ['071', '280'],
  },
  {
    id: 'fin-darlehen',
    title: 'Finanzierung und Darlehensformen',
    kicker: 'Finanzierung · E 1–E 2',
    merksatz:
      'Abzahlungsdarlehen tilgen laufend mit konstanter Tilgung, Annuitätendarlehen mit konstanter Annuität. Fälligkeits- bzw. Festdarlehen zahlen während der Laufzeit nur Zinsen und tilgen am Ende. Die Darlehenssumme folgt aus Auszahlung und Auszahlungskurs. Disagio belastet Liquidität und Aufwand; der Effektivzins liegt über dem Nominalzins.',
    diagrams: ['fin-darlehensarten'],
    rules: [
      {
        kind: 'formula',
        title: 'Abzahlungs- / Tilgungsdarlehen',
        numerator: 'Tilgung = K₀ / n',
        denominator: 'Zinsₜ = Restschuldₜ₋₁ · i',
        note: 'Konstante Tilgung, fallende Zinsen, fallende Annuität = Tilgung + Zinsₜ.',
      },
      {
        kind: 'formula',
        title: 'Annuitätendarlehen',
        numerator: 'A = K₀ · i · (1 + i)^n',
        denominator: '(1 + i)^n − 1',
        note: 'Konstante Annuität; Tilgungsanteil = A − Zinsₜ steigt, der Zinsanteil sinkt.',
      },
      {
        kind: 'formula',
        title: 'Fälligkeits- / Festdarlehen',
        numerator: 'Jahreszins = Nennbetrag · i',
        denominator: 'Tilgung am Laufzeitende = Nennbetrag',
        note: 'Während der Laufzeit fließen nur Zinsen. Die gesamte Tilgung erfolgt in einer Summe am Ende. Die Zinslast bleibt konstant, weil die Restschuld bis zur Fälligkeit dem Nennbetrag entspricht.',
      },
      {
        kind: 'formula',
        title: 'Darlehenssumme aus Auszahlung und Kurs',
        numerator: 'Auszahlungsbetrag',
        denominator: 'Auszahlungskurs',
        note: 'Darlehenssumme = Auszahlungsbetrag / Auszahlungskurs. Beispiel: Auszahlung 97.000 € bei Kurs 97 % → Darlehenssumme 100.000 €. Der Kurs ist als Dezimalzahl einzusetzen (0,97), wenn der Betrag in Euro gerechnet wird.',
      },
      {
        kind: 'formula',
        title: 'Disagio: Aufwand und Liquidität',
        numerator: 'Disagio = Darlehenssumme − Auszahlungsbetrag',
        denominator: '1',
        note: 'Das Disagio mindert sofort die Liquidität, weil weniger ausgezahlt wird als zurückzuzahlen ist. Als Aufwand darf es linear über die Laufzeit verteilt werden (aktiver RAP / Konto 291). Die Zinsen laufen weiter auf den Nennbetrag.',
      },
      {
        kind: 'formula',
        title: 'Näherungsformel Effektivzins',
        numerator: '(Nominalzins + Disagio% / Laufzeit) / Auszahlungskurs × 100',
        denominator: '1',
        note: 'Effektivzins ≈ (Nominalzins + Disagio% / Laufzeit) / Auszahlungskurs × 100. Beispiel: 6 % nominal, 3 % Disagio, 6 Jahre, Kurs 97 % → (6 + 3/6) / 97 × 100 ≈ 6,70 %. Die Formel ist eine Näherung, kein exakter interner Zinsfuß.',
      },
      {
        kind: 'formula',
        title: 'Liquiditäts- vs. Aufwandsbelastung',
        numerator: 'Liquidität: Zins + Tilgung + Disagio-Abfluss',
        denominator: 'Aufwand: Zins + zeitanteiliges Disagio (steuerlich abzugsfähig)',
        note: 'Tilgung belastet die Liquidität, nicht den Aufwand. Zinsen und das verrechnete Disagio sind Aufwand und mindern den steuerlichen Gewinn. Die Steuerersparnis senkt die tatsächliche Nettobelastung des Aufwands, nicht aber die Tilgungsauszahlung.',
      },
    ],
    example: {
      prompt:
        'Aufnahme eines Bankdarlehens 60.000,00 € ohne Disagio, Auszahlung auf das Bankkonto:',
      entries: [
        {
          title: 'Darlehensaufnahme',
          lines: [
            { accountNumber: '280', side: 'soll', amountCents: 6_000_000 },
            { accountNumber: '42', side: 'haben', amountCents: 6_000_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Fälligkeitsdarlehen wie ein Abzahlungsdarlehen behandeln und während der Laufzeit tilgen.',
      'Darlehenssumme mit dem Auszahlungsbetrag gleichsetzen, obwohl ein Auszahlungskurs unter 100 % gilt.',
      'Bei Abzahlungsdarlehen die Zinsen weiter auf den ursprünglichen Nennbetrag rechnen.',
      'Annuität und Tilgung verwechseln.',
      'Disagio als Zinsersparnis missverstehen — es erhöht den Effektivzins.',
      'Tilgung als Aufwand buchen oder die Steuerwirkung der Zinsen auf die Liquiditätsrechnung übertragen.',
    ],
    practicePath: '/ueben/themen/fin-darlehen',
    practiceLabel: 'Darlehensfinanzierung üben',
    accountNumbers: ['280', '42', '291', '751'],
  },
  {
    id: 'fin-leasing-innen',
    title: 'Leasing und Innenfinanzierung',
    kicker: 'Finanzierung · E 3–E 5',
    merksatz:
      'Nach dem Leasingerlass bleibt das wirtschaftliche Eigentum beim Leasinggeber, wenn die Grundmietzeit mindestens 40 % und höchstens 90 % der Nutzungsdauer beträgt; sonst liegt es beim Leasingnehmer. Abschreibungsgegenwerte können die Kapazität erweitern (Lohmann-Ruchti). Rückstellungsfinanzierung ist Innenfinanzierung, solange die Mittel im Unternehmen bleiben.',
    diagrams: ['fin-leasing-korridor'],
    rules: [
      {
        kind: 'formula',
        title: '40-%–90-%-Korridor',
        numerator: 'Grundmietzeit',
        denominator: 'betriebsgewöhnliche Nutzungsdauer',
        note: 'Vollamortisation ohne besondere Kauf- oder Verlängerungsoption: Liegt die Grundmietzeit bei ≥ 40 % bis ≤ 90 % der Nutzungsdauer (auch bei genau 40 % und genau 90 %), wird das Objekt dem Leasinggeber zugerechnet. Liegt sie bei < 40 % oder > 90 %, erfolgt die Zurechnung beim Leasingnehmer. Spezialleasing folgt eigenen Regeln.',
      },
      {
        kind: 'formula',
        title: 'Barwert der Leasingraten',
        numerator: 'Σ Rateₜ / (1 + i)^t',
        denominator: '1',
        note: 'Vergleich mit dem Barkaufpreis: niedrigerer Barwert spricht für Leasing (unter den gesetzten Annahmen).',
      },
      {
        kind: 'formula',
        title: 'Lohmann-Ruchti: Kapazitätserweiterungseffekt',
        numerator: 'freigesetzte AfA-Gegenwerte',
        denominator: 'Anschaffungskosten einer weiteren Anlage',
        note: 'Rechenschema: (1) Jahres-AfA je Anlage, (2) jährlich freigesetzte Mittel, (3) sobald die angesammelten Gegenwerte die AK einer weiteren Anlage erreichen, wird reinvestiert, (4) die neue Anlage setzt selbst AfA frei. Unter den Modellannahmen (konstante AK, lineare AfA, sofortige Reinvestition, keine Zinsen/Steuern) wächst die Kapazität über die Ausgangszahl der Anlagen hinaus.',
      },
      {
        kind: 'formula',
        title: 'Kapitalfreisetzung durch Abschreibung',
        numerator: 'AfA-Gegenwerte in den Erlösen',
        denominator: 'ohne Auszahlung der AfA selbst',
        note: 'Die Mittel stehen bis zur Ersatzbeschaffung zur Verfügung. Das ist Innenfinanzierung durch Vermögensumschichtung.',
      },
      {
        kind: 'formula',
        title: 'Rückstellungsfinanzierung',
        numerator: 'Aufwand der Rückstellungszuführung ohne sofortigen Mittelabfluss',
        denominator: '1',
        note: 'Wird eine Rückstellung gebildet, mindert der Aufwand den Gewinn, die Mittel bleiben aber zunächst im Unternehmen. Bis zur späteren Auszahlung (z. B. Pension oder Prozess) steht dieser Betrag als Innenfinanzierung zur Verfügung. Rückstellungen sind Fremdkapital, kein Eigenkapital.',
      },
    ],
    example: {
      prompt:
        'Zuführung zu Pensionsrückstellungen 8.500,00 € (Aufwand ohne sofortigen Mittelabfluss):',
      entries: [
        {
          title: 'Pensionsrückstellung bilden',
          lines: [
            { accountNumber: '64', side: 'soll', amountCents: 850_000 },
            { accountNumber: '37', side: 'haben', amountCents: 850_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Die Grenzen 40 % und 90 % ausschließen: Genau 40 % und genau 90 % gehören noch zum Korridor mit Zurechnung beim Leasinggeber.',
      'Operate- und Finanzierungsleasing nur nach Vertragstitel statt nach Grundmietzeit und Amortisation unterscheiden.',
      'Beim Lohmann-Ruchti-Effekt die Reinvestition erst nach vollständiger Abschreibung der ersten Anlage ansetzen statt schon bei ausreichenden angesammelten Gegenwerten.',
      'AfA mit Auszahlung gleichsetzen und den Freisetzungseffekt übersehen.',
      'Rückstellungen als Eigenkapital behandeln oder die Rückstellungsfinanzierung der Außenfinanzierung zuordnen.',
    ],
    practicePath: '/ueben/themen/fin-leasing-innen',
    practiceLabel: 'Leasing & Innenfinanzierung üben',
    accountNumbers: ['64', '37', '650', '071', '280'],
  },
  {
    id: 'ag-grundlagen-selbstfinanzierung',
    title: 'Aktiengesellschaft und offene Selbstfinanzierung',
    kicker: 'AG · F 1–F 2',
    merksatz:
      'Vorstand leitet, Aufsichtsrat überwacht, Hauptversammlung entscheidet über Grundlagen und Gewinnverwendung. Bei Grundkapital über 3 Mio. € hat der Vorstand mindestens zwei Personen, sofern die Satzung nicht eine bestimmt; der Aufsichtsrat hat mindestens drei Mitglieder. Offene Selbstfinanzierung thesauriert Gewinn in Rücklagen.',
    diagrams: ['ag-organigramm'],
    rules: [
      {
        kind: 'formula',
        title: 'Mindestbesetzung der Organe',
        numerator: 'Vorstand: § 76 Abs. 2 AktG · Aufsichtsrat: § 95 AktG',
        denominator: '1',
        note: 'Vorstand: Leitung und Vertretung. Bei Grundkapital über 3.000.000 € muss der Vorstand aus mindestens zwei Personen bestehen, sofern die Satzung nicht bestimmt, dass er aus einer Person besteht. Aufsichtsrat: Bestellung und Kontrolle des Vorstands, mindestens drei Mitglieder. Hauptversammlung: Satzung, Entlastung, Gewinnverwendung, Kapitalmaßnahmen.',
      },
      {
        kind: 'formula',
        title: 'Mindesteinzahlung bei Gründung (§ 36a AktG)',
        numerator: '¼ des Nennbetrags jeder Aktie + volles Agio',
        denominator: '1',
        note: 'Vor der Anmeldung muss auf jede Aktie mindestens ein Viertel des geringsten Ausgabebetrags eingezahlt sein. Ein Agio ist in voller Höhe zu leisten. Sacheinlagen sind vollständig zu bewirken.',
      },
      {
        kind: 'formula',
        title: 'Gewinnverwendungsschema (§ 58, § 150 AktG)',
        numerator: 'Jahresüberschuss − Verlustvortrag → gesetzliche Rücklage → andere Gewinnrücklagen → Bilanzgewinn',
        denominator: '1',
        note: 'Zuerst 5 % des um einen Verlustvortrag geminderten Jahresüberschusses in die gesetzliche Rücklage, bis gesetzliche Rücklage und Kapitalrücklagen zusammen 10 % des Grundkapitals erreichen (§ 150 AktG). Vorstand und Aufsichtsrat dürfen nach § 58 AktG Teile des Jahresüberschusses in andere Gewinnrücklagen einstellen. Der Bilanzgewinn geht an die Hauptversammlung: weitere Rücklagen, Dividende, Gewinnvortrag.',
      },
      {
        kind: 'formula',
        title: 'Bilanzkurs',
        numerator: 'bilanzielles Eigenkapital',
        denominator: 'Grundkapital',
        note: 'Ergebnis · 100 ergibt den Bilanzkurs in Prozent. EK je Aktie = bilanzielles EK / Aktienzahl.',
      },
      {
        kind: 'booking',
        title: 'Offene Selbstfinanzierung',
        soll: '335 Bilanzergebnis / Gewinnverwendung',
        haben: '324 andere Gewinnrücklagen',
        note: 'Offene Selbstfinanzierung thesauriert Gewinn sichtbar in Rücklagen. Eigenkapital, Eigenkapitalquote und Bilanzkurs steigen; die Mittel bleiben im Unternehmen.',
      },
    ],
    example: {
      prompt:
        'Einstellung von 150.000,00 € in die anderen Gewinnrücklagen aus dem Bilanzergebnis:',
      entries: [
        {
          title: 'Offene Selbstfinanzierung',
          lines: [
            { accountNumber: '335', side: 'soll', amountCents: 15_000_000 },
            { accountNumber: '324', side: 'haben', amountCents: 15_000_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Vorstand und Aufsichtsrat vertauschen (Leitung vs. Kontrolle) oder die Mindestzahlen nach § 76 Abs. 2 und § 95 AktG übersehen.',
      'Bei der Gründung nur ein Viertel des Agios statt des vollen Agios einzahlen.',
      'Die gesetzliche Rücklage vom Bilanzgewinn statt vom Jahresüberschuss rechnen oder die 10-%-Grenze ignorieren.',
      'Bilanzkurs mit Börsenkurs gleichsetzen.',
      'Thesaurierung als stille statt als offene Selbstfinanzierung bezeichnen.',
    ],
    practicePath: '/ueben/themen/ag-grundlagen-selbstfinanzierung',
    practiceLabel: 'AG & Selbstfinanzierung üben',
    accountNumbers: ['300', '324', '335', '321'],
  },
  {
    id: 'ag-kapitalerhoehung',
    title: 'Kapitalerhöhung gegen Einlagen',
    kicker: 'AG · F 3',
    merksatz:
      'Bei der ordentlichen Kapitalerhöhung erhalten Altaktionäre ein Bezugsrecht. Das Bezugsverhältnis a : n ergibt BR = (Ka − Kn) / (a/n + 1), der Mischkurs ist Km = Ka − BR. Ausübung oder Verkauf der Bezugsrechte hält das Vermögen rechnerisch gleich (Opération blanche). Das Emissionsagio fließt in die Kapitalrücklage.',
    rules: [
      {
        kind: 'formula',
        title: 'Bezugsverhältnis',
        numerator: 'alte Aktien a',
        denominator: 'neue Aktien n',
        note: 'Bezugsverhältnis a : n. Beispiel: 400.000 alte Aktien, 100.000 neue Aktien → 4 : 1. Dann ist a/n = 4. Für eine neue Aktie braucht der Altaktionär vier Bezugsrechte.',
      },
      {
        kind: 'formula',
        title: 'Bezugsrecht',
        numerator: 'Ka − Kn',
        denominator: 'a/n + 1',
        note: 'BR = (Ka − Kn) / (a/n + 1). Ka = alter Kurs, Kn = Bezugskurs der jungen Aktien. Ohne Dividendenabschlag rechnen, sofern die Aufgabe das verlangt.',
      },
      {
        kind: 'formula',
        title: 'Mischkurs',
        numerator: 'Km = Ka − BR',
        denominator: 'oder (a · Ka + n · Kn) / (a + n)',
        note: 'Beide Wege müssen denselben Mischkurs liefern. Nach vollständiger Platzierung notiert die Aktie rechnerisch zum Mischkurs.',
      },
      {
        kind: 'formula',
        title: 'Opération blanche',
        numerator: 'Verkaufserlös der Bezugsrechte = Wertverlust der behaltenen Aktien',
        denominator: '1',
        note: 'Wer die Bezugsrechte verkauft, nimmt BR je alter Aktie ein und hält danach Aktien zum Mischkurs. Wer ausübt, zahlt Kn und hält ebenfalls zum Mischkurs. In beiden Fällen bleibt das Vermögen ohne zusätzlichen wirtschaftlichen Verlust gleich.',
      },
      {
        kind: 'booking',
        title: 'Kapitalerhöhung mit Agio',
        soll: '280 Bank (Ausgabebetrag)',
        haben: '300 Gezeichnetes Kapital + 31 Kapitalrücklage',
        note: 'Nennbetrag bzw. anteiliger Betrag auf 300, Agio auf 31 (§ 272 Abs. 2 Nr. 1 HGB).',
      },
    ],
    example: {
      prompt:
        'Rechenbeispiel: Ka = 120 €, Kn = 80 €, Bezugsverhältnis 4 : 1. BR = (120 − 80) / (4/1 + 1) = 40 / 5 = 8 €. Mischkurs Km = 120 − 8 = 112 €; Gegenprobe (4 · 120 + 1 · 80) / 5 = 112 €. Opération blanche mit 4 alten Aktien: vorher 4 · 120 = 480 €. Verkauf der 4 Bezugsrechte: 4 · 8 = 32 € plus 4 · 112 = 448 €, zusammen 480 €. Ausübung: 480 − 4 · 8 + 80 = 480 € für 5 Aktien à 112 €. Buchung der Kapitalerhöhung: Nennbetrag 200.000,00 €, Agio 80.000,00 €, Einzahlung auf Bank:',
      entries: [
        {
          title: 'Ordentliche Kapitalerhöhung gegen Einlagen',
          lines: [
            { accountNumber: '280', side: 'soll', amountCents: 28_000_000 },
            { accountNumber: '300', side: 'haben', amountCents: 20_000_000 },
            { accountNumber: '31', side: 'haben', amountCents: 8_000_000 },
          ],
        },
      ],
    },
    pitfalls: [
      'Bezugsverhältnis a:n im Nenner falsch als a + n statt a/n + 1 ansetzen.',
      'Agio dem gezeichneten Kapital statt der Kapitalrücklage zuordnen.',
      'Bei Opération Blanche zusätzliche eigene Mittel unterstellen.',
    ],
    practicePath: '/ueben/themen/ag-kapitalerhoehung',
    practiceLabel: 'Kapitalerhöhung üben',
    accountNumbers: ['280', '300', '31'],
  },
  {
    id: 'beschaffung-strategien',
    title: 'Beschaffung: Strategien und Bezugskalkulation',
    kicker: 'Beschaffung · A 1',
    merksatz:
      'Beschaffung wählt zwischen Einzel-, Vorrats- und fertigungssynchroner Belieferung sowie zwischen Single/Multiple und Global/Local Sourcing. Der quantitative Angebotsvergleich folgt der Bezugskette Listeneinkaufspreis → Zieleinkaufspreis → Bareinkaufspreis → Einstandspreis; qualitative Kriterien fasst die Nutzwertanalyse in gewichtete Punkte.',
    rules: [
      {
        kind: 'formula',
        title: 'Bezugskalkulation (Einstandspreis)',
        numerator: 'Bareinkaufspreis + Bezugskosten',
        denominator: '1',
        note: 'Listeneinkaufspreis − Liefererrabatt = Zieleinkaufspreis − Liefererskonto = Bareinkaufspreis. Bezugskosten (Fracht, Verpackung, Zoll) addieren zum Einstandspreis/Bezugspreis.',
      },
      {
        kind: 'formula',
        title: 'Nutzwertanalyse',
        numerator: 'Σ (Punkte × Gewicht)',
        denominator: '1',
        note: 'Gewichte müssen 100 % ergeben. Der Lieferant mit dem höchsten Nutzwert gewinnt unter den gesetzten Kriterien.',
      },
      {
        kind: 'formula',
        title: 'Beschaffungsstrategien',
        numerator: 'Einzel · Vorrat · JIT/JIS',
        denominator: 'Single/Multiple · Global/Local',
        note: 'Fertigungssynchron (Just-in-Time/Sequence) vermeidet Abnehmerlager, braucht aber verlässliche Lieferanten. Single Sourcing senkt Preise, erhöht Abhängigkeit.',
      },
    ],
    example: {
      prompt:
        'Bareinkauf von Rohstoffen 10.584,00 € netto zuzüglich 19 % Vorsteuer und 240,00 € Fracht (netto) auf Ziel. Aktivierung der Bezugskosten im Wareneinkauf:',
      entries: [
        {
          title: 'Wareneinkauf mit Bezugskosten auf Ziel',
          lines: [
            { accountNumber: '600', side: 'soll', amountCents: 1_082_400 },
            { accountNumber: '260', side: 'soll', amountCents: 205_656 },
            { accountNumber: '44', side: 'haben', amountCents: 1_288_056 },
          ],
        },
      ],
    },
    pitfalls: [
      'Skonto vom Listeneinkaufspreis statt vom Zieleinkaufspreis rechnen.',
      'Bezugskosten vergessen oder doppelt zur Umsatzsteuer des Warenwerts zählen.',
      'Nutzwertanalyse nur über den Preis entscheiden und Gewichte ignorieren.',
    ],
    practicePath: '/ueben/themen/beschaffung-strategien',
    practiceLabel: 'Beschaffungsstrategien üben',
    accountNumbers: ['600', '260', '44', '280'],
  },
  {
    id: 'beschaffung-instrumente-lager',
    title: 'ABC/XYZ, Bestellmenge und Lagerkennzahlen',
    kicker: 'Beschaffung · A 2–A 3',
    diagrams: ['beschaffung-abc'],
    merksatz:
      'ABC sortiert nach Verbrauchswert, XYZ nach Verbrauchsregelmäßigkeit. Der Meldebestand sichert die Versorgung bis zur Nachlieferung. Die Andler-Formel bestimmt die kostenminimale Bestellmenge. Lagerkennzahlen nutzen das kaufmännische Jahr mit 360 Tagen und den durchschnittlichen Lagerbestand (AB + EB) / 2.',
    rules: [
      {
        kind: 'formula',
        title: 'Meldebestand (Bestellpunkt)',
        numerator: 'Tagesverbrauch × Wiederbeschaffungszeit + Sicherheitsbestand',
        denominator: '1',
        note: 'Unterschreitet der Bestand den Meldebestand, wird nachbestellt. Der Sicherheitsbestand puffert Unsicherheit.',
      },
      {
        kind: 'formula',
        title: 'Optimale Bestellmenge (Andler)',
        numerator: '√(200 · M · K_b / (p · i))',
        denominator: '1',
        note: 'M = Jahresbedarf, K_b = bestellfixe Kosten, p = Einstandspreis je Stück, i = Lagerzinssatz als Prozentzahl (z. B. 18 für 18 %). Die 200-Variante gehört zur Prozentform.',
      },
      {
        kind: 'formula',
        title: 'Lagerkennzahlen (360 Tage)',
        numerator: '(AB + EB) / 2 · Umschlag · Lagerdauer',
        denominator: '360 / Umschlagshäufigkeit',
        note: 'Umschlagshäufigkeit = Jahresverbrauch / durchschnittlicher Lagerbestand. Lagerdauer = 360 / Umschlagshäufigkeit. Lagerzinsen = durchschnittlicher Lagerbestand · Lagerzinssatz.',
      },
    ],
    example: {
      prompt:
        'Wareneinkauf auf Lager 4.800,00 € netto zuzüglich 19 % Vorsteuer per Bank:',
      entries: [
        {
          title: 'Vorratseinkauf',
          lines: [
            { accountNumber: '600', side: 'soll', amountCents: 480_000 },
            { accountNumber: '260', side: 'soll', amountCents: 91_200 },
            { accountNumber: '280', side: 'haben', amountCents: 571_200 },
          ],
        },
      ],
    },
    pitfalls: [
      'Bei Andler i als Dezimalzahl (0,18) in die 200-Formel stecken — dann stimmt die Wurzel nicht.',
      'Lagerdauer mit 365 statt 360 Tagen rechnen, obwohl die Aufgabe das kaufmännische Jahr verlangt.',
      'Durchschnittlichen Lagerbestand als AB allein statt (AB + EB) / 2 ansetzen.',
    ],
    practicePath: '/ueben/themen/beschaffung-instrumente-lager',
    practiceLabel: 'Lager & Bestellmenge üben',
    accountNumbers: ['600', '260', '280'],
  },
  {
    id: 'marketing-marktforschung',
    title: 'Absatzmarketing und Marktforschung',
    kicker: 'Marketing · C 1–C 2',
    merksatz:
      'Auf dem Käufermarkt überwiegt das Angebot, auf dem Verkäufermarkt die Nachfrage. Der Marketing-Mix bündelt die 4 P. Marktforschung unterscheidet Primärerhebung (Befragung, Beobachtung, Experiment, Panel) und Sekundärnutzung vorhandener Daten. Marktpotenzial, Marktvolumen, Ausschöpfungsgrad sowie absoluter und relativer Marktanteil messen die Marktposition.',
    rules: [
      {
        kind: 'formula',
        title: 'Absoluter Marktanteil',
        numerator: 'eigener Umsatz',
        denominator: 'Marktvolumen',
        note: 'Ergebnis · 100 ergibt Prozent. Der relative Marktanteil teilt den eigenen Marktanteil durch den des stärksten Konkurrenten (ohne × 100).',
      },
      {
        kind: 'formula',
        title: 'Ausschöpfungsgrad',
        numerator: 'Marktvolumen',
        denominator: 'Marktpotenzial',
        note: 'Zeigt, welcher Anteil des potenziellen Marktes bereits realisiert ist (· 100 für Prozent).',
      },
      {
        kind: 'formula',
        title: 'Marketing-Mix (4 P)',
        numerator: 'Product · Price · Place · Promotion',
        denominator: '1',
        note: 'Produkt-, Preis-, Distributions- und Kommunikationspolitik greifen ineinander.',
      },
    ],
    example: {
      prompt:
        'Zielverkauf fertiger Erzeugnisse 4.800,00 € netto zuzüglich 19 % Umsatzsteuer:',
      entries: [
        {
          title: 'Umsatz auf Ziel',
          lines: [
            { accountNumber: '240', side: 'soll', amountCents: 571_200 },
            { accountNumber: '501', side: 'haben', amountCents: 480_000 },
            { accountNumber: '480', side: 'haben', amountCents: 91_200 },
          ],
        },
      ],
    },
    pitfalls: [
      'Marktvolumen und Marktpotenzial vertauschen.',
      'Relativen Marktanteil mit × 100 als Prozent ausweisen, obwohl die Aufgabe das Verhältnis verlangt.',
      'Primär- und Sekundärforschung verwechseln: vorhandene Studien sind sekundär.',
    ],
    practicePath: '/ueben/themen/marketing-marktforschung',
    practiceLabel: 'Marktforschung üben',
    accountNumbers: ['240', '501', '480'],
  },
  {
    id: 'marketing-produkt-preis',
    title: 'Produkt- und Preispolitik',
    kicker: 'Marketing · C 3–C 4',
    merksatz:
      'Der Produktlebenszyklus läuft über Einführung, Wachstum, Reife, Sättigung und Degeneration; Umsatz und Gewinn folgen typischen Verläufen. Die BCG-Matrix trägt den relativen Marktanteil von niedrig links nach hoch rechts und das Marktwachstum von niedrig unten nach hoch oben: Question Marks oben links, Stars oben rechts, Poor Dogs unten links, Cash Cows unten rechts. Die Preiselastizität E = (Δx/x) / (Δp/p) misst die Mengenreaktion auf eine Preisänderung.',
    diagrams: ['marketing-plz', 'marketing-bcg'],
    rules: [
      {
        kind: 'formula',
        title: 'Produktlebenszyklus: fünf Phasen',
        numerator: 'Einführung → Wachstum → Reife → Sättigung → Degeneration',
        denominator: '1',
        note: 'Einführung: Umsatz startet niedrig, Gewinn oft negativ wegen hoher Einführungs- und Entwicklungskosten. Wachstum: Umsatz steigt stark, Gewinn wird positiv und wächst. Reife: Umsatz wächst langsamer, Gewinn erreicht oft den Höhepunkt. Sättigung: Umsatz stagniert auf hohem Niveau, Gewinn beginnt zu sinken. Degeneration: Umsatz und Gewinn gehen zurück.',
      },
      {
        kind: 'formula',
        title: 'Preiselastizität',
        numerator: 'Δx / x',
        denominator: 'Δp / p',
        note: 'E = (Δx/x) / (Δp/p), bezogen auf die Ausgangswerte. |E| > 1: elastisch, die Menge reagiert überproportional. |E| < 1: unelastisch, die Menge reagiert unterproportional. |E| = 1: proportional. Das Vorzeichen ist bei normaler Nachfrage negativ; viele Aufgaben werten den Betrag.',
      },
      {
        kind: 'formula',
        title: 'BCG-Felder und Normstrategien',
        numerator: 'relativer Marktanteil × Marktwachstum',
        denominator: 'hoch/niedrig',
        note: 'Achsen: relativer Marktanteil niedrig links → hoch rechts, Marktwachstum niedrig unten → hoch oben. Question Mark oben links (niedriger Anteil, hohes Wachstum): selektieren — investieren oder abstoßen. Star oben rechts (hoch/hoch): investieren und Position halten. Poor Dog unten links (niedrig/niedrig): desinvestieren bzw. eliminieren. Cash Cow unten rechts (hoch/niedrig): abschöpfen, wenig investieren, Mittel für Stars und Question Marks nutzen.',
      },
      {
        kind: 'formula',
        title: 'Skimming vs. Penetration',
        numerator: 'hoher Einführungspreis → später senken',
        denominator: 'niedriger Einführungspreis → Marktanteil',
        note: 'Skimming schöpft Zahlungsbereitschaft ab; Penetration baut schnell Volumen auf.',
      },
    ],
    example: {
      prompt:
        'Barverkauf 1.200,00 € netto zuzüglich 19 % Umsatzsteuer:',
      entries: [
        {
          title: 'Barverkauf',
          lines: [
            { accountNumber: '280', side: 'soll', amountCents: 142_800 },
            { accountNumber: '501', side: 'haben', amountCents: 120_000 },
            { accountNumber: '480', side: 'haben', amountCents: 22_800 },
          ],
        },
      ],
    },
    pitfalls: [
      'Die fünf PLZ-Phasen verkürzen oder Sättigung mit Reife gleichsetzen; der Gewinn kippt oft schon in der Sättigung, während der Umsatz noch hoch ist.',
      'Bei der Elastizität Nenner und Zähler vertauschen oder auf den neuen statt auf den Ausgangswert beziehen.',
      'Cash Cow und Star vertauschen (Wachstum vs. Marktanteil) oder Poor Dogs weiter mit hohen Investitionen fördern.',
      'Differenzierung (Varianten) mit Diversifikation (neue Felder/Märkte) verwechseln.',
    ],
    practicePath: '/ueben/themen/marketing-produkt-preis',
    practiceLabel: 'Produkt & Preis üben',
    accountNumbers: ['280', '501', '480'],
  },
  {
    id: 'marketing-distribution-kommunikation',
    title: 'Distributions- und Kommunikationspolitik',
    kicker: 'Marketing · C 5–C 6',
    merksatz:
      'Direkter Absatz verzichtet auf Handelsstufen; indirekter Absatz nutzt Absatzmittler. Der Kostenvergleich Reisender vs. Handelsvertreter liefert einen kritischen Umsatz. Kommunikationspolitik umfasst Werbung, Sales Promotion, Product Placement, Influencer Marketing, Sponsoring und PR; AIDA beschreibt die Werbewirkung. E-Commerce-Kennzahlen sind TKP und Conversion Rate.',
    rules: [
      {
        kind: 'formula',
        title: 'Kritischer Umsatz Reisender / Handelsvertreter',
        numerator: 'Fixgehalt_Reisender',
        denominator: 'Provisionssatz_HV − Provisionssatz_Reisender',
        note: 'Beispiel: 48.000 + 0,02x = 0,08x → x = 800.000 €. Darunter oft der Reisende teurer, darüber der Handelsvertreter.',
      },
      {
        kind: 'formula',
        title: 'Tausenderkontaktpreis (TKP)',
        numerator: 'Werbekosten',
        denominator: 'Reichweite',
        note: 'TKP = Werbekosten / Reichweite × 1.000. Vergleicht die Kosten je 1.000 Kontakte.',
      },
      {
        kind: 'formula',
        title: 'Conversion Rate',
        numerator: 'Bestellungen',
        denominator: 'Besucher',
        note: 'Ergebnis · 100 ergibt Prozent. Misst, welcher Anteil der Besucher bestellt.',
      },
    ],
    example: {
      prompt:
        'Werbekosten (Anzeigen) 3.600,00 € netto zuzüglich 19 % Vorsteuer per Bank:',
      entries: [
        {
          title: 'Werbeaufwand',
          lines: [
            { accountNumber: '687', side: 'soll', amountCents: 360_000 },
            { accountNumber: '260', side: 'soll', amountCents: 68_400 },
            { accountNumber: '280', side: 'haben', amountCents: 428_400 },
          ],
        },
      ],
    },
    pitfalls: [
      'Beim kritischen Umsatz Fixgehalt und Provisionssätze vertauschen.',
      'TKP ohne × 1.000 berechnen oder Reichweite mit Klicks verwechseln.',
      'AIDA-Reihenfolge durcheinanderbringen (Attention → Interest → Desire → Action).',
    ],
    practicePath: '/ueben/themen/marketing-distribution-kommunikation',
    practiceLabel: 'Distribution & Kommunikation üben',
    accountNumbers: ['687', '260', '280'],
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
