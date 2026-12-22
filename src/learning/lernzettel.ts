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
      'Zugang zum Devisenkurs des Geschäftstags. Nach § 256a HGB ist bei Restlaufzeit ≤ 1 Jahr der Devisenkassamittelkurs am Bilanzstichtag maßgebend; bei > 1 Jahr begrenzt das Anschaffungskosten-/Höchstwertprinzip unrealisierte Gewinne. Der Schulkontenrahmen kennt kein Devisenkonto — Kursverlust über 699, Kursgewinn über 543.',
    rules: [
      {
        kind: 'booking',
        title: 'Zugang auf Ziel',
        soll: '608 Aufwendungen für Handelswaren',
        haben: '44 Verbindlichkeiten a. LL.',
        note: 'Fremdwährungsbetrag × Zugangskurs.',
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
      'Unrealisierte Kursgewinne bei Verbindlichkeiten ausweisen, obwohl der Kurs gefallen ist und das Realisationsprinzip greift.',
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
      'Vorsicht, Realisation und Imparität steuern den Gewinnausweis. Niederstwert schützt das Vermögen, Höchstwert die Schuldenbewertung. Das Stichtagsprinzip fixiert den Blick auf den Abschlussstichtag; die Maßgeblichkeit verknüpft Handels- und Steuerbilanz.',
    rules: [
      {
        kind: 'booking',
        title: 'Vorsichts- und Imparitätsprinzip',
        soll: 'Verluste und Risiken früh erfassen',
        haben: 'Gewinne erst bei Realisation',
        note: 'Imparität: ungleiche Behandlung von Gewinn und Verlust.',
      },
      {
        kind: 'booking',
        title: 'Niederstwert (UV)',
        soll: '653 Abschreibungen auf UV',
        haben: 'Vorrats- oder Forderungskonto',
        note: 'Streng im Umlaufvermögen.',
      },
      {
        kind: 'booking',
        title: 'Höchstwert (Schulden)',
        soll: 'Aufwand (z. B. 699)',
        haben: 'Verbindlichkeit 44',
        note: 'Höherer Erfüllungsbetrag am Stichtag.',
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
      'Neben klassischen Quoten gehören Cashflow, Anlagen- und Umlaufintensität sowie der Leverage-Effekt zur Jahresabschlussanalyse. Der indirekte Cashflow startet beim Jahresüberschuss; der Leverage ist positiv, wenn die Gesamtkapitalrentabilität über dem Fremdkapitalzins liegt.',
    rules: [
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
      'Die lineare Gesamtkostenfunktion lautet K(x) = Kf + kv · x. Der Break-even liegt, wo der Stückdeckungsbeitrag die Fixkosten trägt. Kurzfristig darf der Preis bis auf kv sinken, langfristig muss er die vollen Stückkosten k decken.',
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
        title: 'Break-even-Menge',
        numerator: 'Kf',
        denominator: 'p − kv',
        note: 'xBEP = Kf / (p − kv). Der Nenner ist der Stückdeckungsbeitrag. Beispiel: Kf 24.000 €, p 40 €, kv 25 € → xBEP = 24.000 / 15 = 1.600 Stück.',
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
      'Die Zuschlagskalkulation baut vom Fertigungsmaterial über Herstell- und Selbstkosten bis zum Listenpreis. Skonto, Provision und Rabatt werden im Hundert vom jeweils höheren Preis gerechnet. Vorwärts geht von den Kosten zum Preis, rückwärts vom Preis zum Gewinn.',
    rules: [
      {
        kind: 'formula',
        title: 'Kalkulationsschema vorwärts',
        numerator: 'FM + MGK + FL + FGK + SEKF + VwGK + VtGK + SEKV + Gewinnzuschlag',
        denominator: '1',
        note: 'Stufen: Materialkosten → Fertigungskosten → Herstellkosten → Selbstkosten → Barverkaufspreis. Danach folgen Skonto, Provision und Rabatt bis zum Listenverkaufspreis.',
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
      'Sondereinzelkosten der Fertigung in den FGK-Zuschlag mischen. SEKF werden dem Träger direkt zugerechnet.',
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
      'Der Stückdeckungsbeitrag ist db = p − kv und zeigt, was eine Einheit zur Deckung der Fixkosten beiträgt. Am Engpass zählt db je Engpasseinheit. Ein Zusatzauftrag bei freier Kapazität lohnt, sobald db positiv ist. Make-or-Buy vergleicht Eigenfertigung und Fremdbezug über die kritische Menge.',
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
        title: 'Engpassbezogener Deckungsbeitrag',
        numerator: 'Stückdeckungsbeitrag db',
        denominator: 'Engpassverbrauch je Stück',
        note: 'Engpassrang = db / Engpasseinheit, etwa Maschinenminuten. Zuerst fertigen, was je knapper Minute den höchsten Deckungsbeitrag bringt.',
      },
      {
        kind: 'formula',
        title: 'Zusatzauftrag bei freier Kapazität',
        numerator: 'Preis des Zusatzauftrags − kv',
        denominator: '1',
        note: 'Liegt freie Kapazität vor und ist db > 0, erhöht der Zusatzauftrag das Betriebsergebnis. Fixkosten fallen ohnehin an und bleiben in der Entscheidung außen vor.',
      },
      {
        kind: 'formula',
        title: 'Make-or-Buy: kritische Menge',
        numerator: 'Kf der Eigenfertigung',
        denominator: 'Fremdbezugspreis − kv der Eigenfertigung',
        note: 'x_krit = Kf / (p_fremd − kv). Unterhalb der kritischen Menge ist Fremdbezug günstiger, oberhalb die Eigenfertigung, sofern p_fremd > kv.',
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
      'Produkte am Engpass nach dem höchsten Stückdeckungsbeitrag reihen statt nach db je Engpasseinheit.',
      'Beim Zusatzauftrag mit freien Kapazitäten die Fixkosten anteilig abziehen und so einen positiven Deckungsbeitrag verwerfen.',
      'Make-or-Buy nur über kv vergleichen und die sprungfixen Kosten der Eigenfertigung in der kritischen Menge vergessen.',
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
      'Statische Verfahren vergleichen Durchschnittswerte einer Periode ohne Zeitwert des Geldes. In der Kostenvergleichsrechnung zählen kalkulatorische AfA (AK − RW) / n und kalkulatorische Zinsen ((AK + RW) / 2) · i. Die Amortisationsdauer misst, wann das eingesetzte Kapital zurückfließt.',
    rules: [
      {
        kind: 'formula',
        title: 'Kalkulatorische Abschreibung',
        numerator: 'AK − RW',
        denominator: 'n',
        note: 'Lineare Verteilung der Anschaffungskosten abzüglich Restwert über die Nutzungsdauer.',
      },
      {
        kind: 'formula',
        title: 'Kalkulatorische Zinsen (Durchschnitt)',
        numerator: '(AK + RW) / 2',
        denominator: '1 / i',
        note: 'Durchschnittlich gebundenes Kapital mal Kalkulationszinssatz i. Beispiel: AK 96.000 €, RW 6.000 €, i = 10 % → Zinsen 5.100 €.',
      },
      {
        kind: 'formula',
        title: 'Kritische Menge',
        numerator: 'Fixkosten_B − Fixkosten_A',
        denominator: 'kv_A − kv_B',
        note: 'Menge, bei der zwei Anlagen dieselben Gesamtkosten haben. Darunter die anlagenärmere Fixkostenalternative, darüber die mit niedrigeren variablen Kosten.',
      },
      {
        kind: 'formula',
        title: 'Amortisation (Durchschnitt)',
        numerator: 'AK',
        denominator: 'Gewinn + kalk. AfA',
        note: 'Durchschnittlicher Jahresrückfluss im Nenner. Die Kumulationsmethode addiert die tatsächlichen Periodenrückflüsse, bis AK erreicht ist.',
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
      'Der Kapitalwert C₀ diskontiert alle Einzahlungsüberschüsse und den Liquidationserlös auf t = 0 und zieht I₀ ab. C₀ ≥ 0 bedeutet Vorteilhaftigkeit bei gegebenem Kalkulationszinssatz. Höhere Zinssätze senken typischerweise C₀.',
    rules: [
      {
        kind: 'formula',
        title: 'Kapitalwert',
        numerator: '−I₀ + Σ (Eₜ − Aₜ) / (1 + i)^t + Lₙ / (1 + i)^n',
        denominator: '1',
        note: 'Perioden t = 1…n. Alle Beträge explizit angeben; fehlende Liquidationserlöse als Lₙ = 0 setzen.',
      },
      {
        kind: 'formula',
        title: 'Entscheidungsregel',
        numerator: 'C₀',
        denominator: '≥ 0',
        note: 'Bei Alternativenvergleich gewinnt die Alternative mit dem höheren Kapitalwert (bei gleichem i und vergleichbarem Risiko).',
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
      'Liquidationserlös vergessen oder undiskontiert addieren.',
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
      'Außen- vs. Innenfinanzierung und Eigen- vs. Fremdfinanzierung systematisieren jeden Mittelzufluss. Tilgungsdarlehen: konstante Tilgung, fallende Annuität. Annuitätendarlehen: konstante Annuität, steigende Tilgung. Festdarlehen: nur Zinsen während der Laufzeit, Tilgung am Ende. Disagio mindert die Auszahlung und erhöht den Effektivzins.',
    rules: [
      {
        kind: 'formula',
        title: 'Tilgungsdarlehen',
        numerator: 'Tilgung = K₀ / n',
        denominator: 'Zinsₜ = Restschuldₜ₋₁ · i',
        note: 'Annuität = Tilgung + Zinsₜ fällt über die Laufzeit.',
      },
      {
        kind: 'formula',
        title: 'Annuitätendarlehen',
        numerator: 'A = K₀ · i · (1 + i)^n',
        denominator: '(1 + i)^n − 1',
        note: 'Konstante Annuität; Tilgungsanteil = A − Zinsₜ steigt.',
      },
      {
        kind: 'formula',
        title: 'Festdarlehen / Disagio',
        numerator: 'Jahreszins = Nennbetrag · i',
        denominator: 'Auszahlung = Nennbetrag · (1 − Disagio)',
        note: 'Tilgung erst am Laufzeitende. Disagio bezieht Zinsen weiter auf den Nennbetrag.',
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
      'Bei Tilgungsdarlehen die Zinsen weiter auf den ursprünglichen Nennbetrag rechnen.',
      'Annuität und Tilgung verwechseln.',
      'Disagio als Zinsersparnis missverstehen — es erhöht den Effektivzins.',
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
      'Operate-Leasing belässt typischerweise das Investitionsrisiko beim Geber; Finanzierungsleasing amortisiert weitgehend über die Grundmietzeit. Die 40-%–90-%-Regel grenzt das wirtschaftliche Eigentum ab. Abschreibungs- und Rückstellungsgegenwerte schaffen Innenfinanzierungsspielraum (Kapitalfreisetzung, Lohmann-Ruchti).',
    rules: [
      {
        kind: 'formula',
        title: '40-%–90-%-Korridor',
        numerator: 'Grundmietzeit',
        denominator: 'betriebsgewöhnliche Nutzungsdauer',
        note: 'Vollamortisation ohne besondere Kauf-/Verlängerungsoption: Im Korridor ≥ 40 % bis ≤ 90 % (auch bei genau 40 % und genau 90 %) bleibt das wirtschaftliche Eigentum typischerweise beim Leasinggeber. Bei < 40 % oder > 90 % bzw. Spezialleasing typischerweise beim Leasingnehmer.',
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
        title: 'Kapitalfreisetzung',
        numerator: 'AfA-Gegenwerte in den Erlösen',
        denominator: 'ohne Auszahlung der AfA selbst',
        note: 'Die Mittel stehen bis zur Ersatzbeschaffung zur Verfügung. Rückstellungszuführungen wirken analog bis zur Auszahlung.',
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
      'Operate- und Finanzierungsleasing nur nach Vertragstitel statt nach Grundmietzeit und Amortisation unterscheiden.',
      'AfA mit Auszahlung gleichsetzen und den Freisetzungseffekt übersehen.',
      'Rückstellungen als Eigenkapital behandeln.',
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
      'Vorstand leitet, Aufsichtsrat überwacht, Hauptversammlung entscheidet über Grundlagen und Gewinnverwendung. Offene Selbstfinanzierung thesauriert Gewinn in Rücklagen — Eigenkapital, Eigenkapitalquote und Bilanzkurs steigen.',
    rules: [
      {
        kind: 'formula',
        title: 'Bilanzkurs',
        numerator: 'bilanzielles Eigenkapital',
        denominator: 'Grundkapital',
        note: 'Ergebnis · 100 ergibt den Bilanzkurs in Prozent. EK je Aktie = bilanzielles EK / Aktienzahl.',
      },
      {
        kind: 'booking',
        title: 'Thesaurierung in Gewinnrücklagen',
        soll: '335 Bilanzergebnis / Gewinnverwendung',
        haben: '324 andere Gewinnrücklagen',
        note: 'Offene Selbstfinanzierung: sichtbare Erhöhung der Rücklagen aus dem Jahresüberschuss.',
      },
      {
        kind: 'formula',
        title: 'Organe der AG',
        numerator: 'Vorstand · Aufsichtsrat · Hauptversammlung',
        denominator: '1',
        note: 'Vorstand: Leitung und Vertretung. Aufsichtsrat: Bestellung und Kontrolle. HV: Satzung, Entlastung, Gewinnverwendung, Kapitalmaßnahmen.',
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
      'Vorstand und Aufsichtsrat vertauschen (Leitung vs. Kontrolle).',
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
      'Bei der ordentlichen Kapitalerhöhung erhalten Altaktionäre ein Bezugsrecht. BR = (Kₐ − Kₙ) / (a/n + 1), Mischkurs Kₘ = Kₐ − BR. Das Emissionsagio fließt in die Kapitalrücklage. Ausübung oder Verkauf der Bezugsrechte gleicht das Vermögen rechnerisch aus (Opération Blanche ohne zusätzlichen Mitteleinsatz).',
    rules: [
      {
        kind: 'formula',
        title: 'Bezugsrecht',
        numerator: 'Kₐ − Kₙ',
        denominator: 'a/n + 1',
        note: 'a = alte Aktien, n = neue Aktien im Bezugsverhältnis. Ohne Dividendenabschlag rechnen, sofern die Aufgabe das verlangt.',
      },
      {
        kind: 'formula',
        title: 'Mischkurs',
        numerator: 'Kₘ = Kₐ − BR',
        denominator: 'oder (a · Kₐ + n · Kₙ) / (a + n)',
        note: 'Beide Wege müssen denselben Mischkurs liefern.',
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
        'Kapitalerhöhung: Nennbetrag 200.000,00 €, Agio 80.000,00 €, Einzahlung auf Bank:',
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
      'Der Produktlebenszyklus und die BCG-Matrix steuern das Portfolio (Question Marks, Stars, Cash Cows, Poor Dogs). Produktpolitik umfasst Innovation, Variation, Differenzierung, Diversifikation und Elimination; Sortimentsbreite und -tiefe beschreiben das Angebot. Preisstrategien reichen von Skimming und Penetration bis zur Preisdifferenzierung. Die Preiselastizität misst die Mengenreaktion — oft als Betrag |ε|.',
    rules: [
      {
        kind: 'formula',
        title: 'Preiselastizität (Betrag)',
        numerator: '|% Mengenänderung|',
        denominator: '|% Preisänderung|',
        note: 'Bezogen auf den Ausgangswert. |ε| > 1 elastisch, |ε| < 1 unelastisch. In Aufgaben klar angeben, ob Betrag oder Vorzeichen gefordert ist.',
      },
      {
        kind: 'formula',
        title: 'BCG-Felder',
        numerator: 'relativer Marktanteil × Marktwachstum',
        denominator: 'hoch/niedrig',
        note: 'Star: hoch/hoch. Cash Cow: hoch/niedrig. Question Mark: niedrig/hoch. Poor Dog: niedrig/niedrig.',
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
      'Bei der Elastizität Nenner und Zähler vertauschen oder auf den neuen statt auf den Ausgangswert beziehen.',
      'Cash Cow und Star vertauschen (Wachstum vs. Marktanteil).',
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
