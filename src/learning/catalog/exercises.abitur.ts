import type { CatalogExercise, ExpectedChoice, ExpectedNumeric } from './types'

function numeric(
  partial: Omit<CatalogExercise, 'expectedLines' | 'expectedNumeric' | 'expectedChoice'> & {
    expectedNumeric: ExpectedNumeric
  },
): CatalogExercise {
  return { ...partial, expectedLines: [], expectedNumeric: partial.expectedNumeric }
}

function choice(
  partial: Omit<CatalogExercise, 'expectedLines' | 'expectedNumeric' | 'expectedChoice'> & {
    expectedChoice: ExpectedChoice
  },
): CatalogExercise {
  return { ...partial, expectedLines: [], expectedChoice: partial.expectedChoice }
}

const THEME = 'abitur-bwl-bw'

const CARTECH =
  'Die CarTech KG plant für das zweite Quartal 2019: Deluxe 6.000 Stück (Kapazität 6.800), Verkaufspreis 290,00 €, variable Stückkosten 180,00 €; Standard 11.000 Stück (Kapazität 12.500), Verkaufspreis 145,00 €, variable Stückkosten 99,50 €. Fixkosten der Periode: 975.500,00 €.'

const WEISS =
  'Die Weiß KG in Wertheim hat 2.700 Fertigungsstunden je Quartal und Fixkosten von 750.000,00 €. EM-50: Fertigungsmaterial 350,00 €, Fertigungslohn 130,00 €, sonstige variable Kosten 20,00 €, Preis 1.600,00 €, 5 Fertigungsstunden je Stück. EM-80: Fertigungsmaterial 380,00 €, Fertigungslohn 156,00 €, sonstige variable Kosten 64,00 €, Preis 2.700,00 €, 6 Stunden je Stück. EM-100: Fertigungsmaterial 480,00 €, Fertigungslohn 182,00 €, sonstige variable Kosten 92,00 €, Preis 3.050,00 €, 7 Stunden je Stück.'

const BATTERIES_A =
  'Die Innovative Batteries GmbH plant 30.000 Stück im Jahr. Anlage A: Anschaffungskosten 1.850.000,00 €, Nutzungsdauer 6 Jahre, Restwert 50.000,00 €, Fertigungslöhne 200.000,00 €, Fertigungsmaterial 400.000,00 €, Gehälter 144.500,00 €, sonstige variable Kosten 300.000,00 €, sonstige fixe Kosten 220.000,00 €. Lineare Abschreibung, Kalkulationszins 6 %.'

const AMORT =
  'Investition: Anschaffungskosten 300.000,00 €, Nutzungsdauer 6 Jahre, Restwert 0,00 €, sonstige Fixkosten 125.000,00 €, variable Kosten 125,00 € je Stunde bei 2.400 Stunden, Umsatz 510.000,00 €. Lineare Abschreibung.'

const FEST =
  'Kapitalbedarf 1.632.000,00 €. Angebot: Festdarlehen, Nominalzins 4 % p. a., Laufzeit 5 Jahre, Auszahlungskurs 96 %.'

const LEASING =
  'Ein E-Transporter kostet 220.800,00 €. Variante Darlehen: Auszahlung 96 %, Zinssatz 4 % p. a., Laufzeit 4 Jahre, jährliche Ratentilgung. Variante Leasing: Jahresrate 30 % der Anschaffungskosten über 4 Jahre.'

const FINANZ =
  'Eine AG erwirbt 2.000 Aktien à 82,10 € zuzüglich 0,5 % Erwerbsspesen als Finanzanlage. Kurs am 31.12.2018: 72,50 €. Die Wertminderung gilt als vorübergehend. Ziel ist ein möglichst hoher Jahresüberschuss.'

const LKW =
  'LKW: Listenpreis 88.000,00 € netto, 10 % Rabatt, Zulassung 200,00 €, Kfz-Versicherung 1.600,00 €, Anhängerkupplung 2.380,00 € brutto (19 % USt), Tankfüllung 476,00 € brutto, Kfz-Steuer 300,00 €, Kühlaggregat 2.600,00 € netto. Betriebsbereit am 24.04.2019, Nutzungsdauer 9 Jahre, lineare AfA, Restwert 0.'

/**
 * Ausgewählte BWL-Teilaufgaben schriftlicher Abiturprüfungen am
 * Wirtschaftsgymnasium Baden-Württemberg. Sachverhalte sind neu formuliert;
 * die Zahlen entsprechen den geprüften Originalfällen.
 */
export const ABITUR_CATALOG_EXERCISES: CatalogExercise[] = [
  numeric({
    id: 'ex-abi-01a',
    themeId: THEME,
    title: 'BW Abitur 2019: Betriebsergebnis vor Zusatzauftrag',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: `${CARTECH} Ermittle das Betriebsergebnis vor einem möglichen Zusatzauftrag. Ergebnis in Euro.`,
    explanation:
      'Deluxe: Stück-DB = 290,00 − 180,00 = 110,00 €, DB = 6.000 · 110,00 = 660.000,00 €. Standard: Stück-DB = 145,00 − 99,50 = 45,50 €, DB = 11.000 · 45,50 = 500.500,00 €. Gesamtdeckungsbeitrag = 1.160.500,00 €. Betriebsergebnis = 1.160.500,00 − 975.500,00 = 185.000,00 €.',
    sourceRef: 'BW Abitur 2019 A1 TA 6 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 185_000, unit: '€', tolerance: 1, decimals: 2 },
  }),
  choice({
    id: 'ex-abi-01b',
    themeId: THEME,
    title: 'BW Abitur 2019: Zusatzauftrag annehmen?',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: `${CARTECH} Ein Zusatzauftrag über 1.000 Stück Standard zum Preis 118,00 €/Stück liegt vor. Die Fixkosten bleiben unverändert. Soll der Zusatzauftrag angenommen werden?`,
    explanation:
      'Freie Kapazität Standard = 12.500 − 11.000 = 1.500 Stück, der Auftrag über 1.000 Stück passt hinein. Stück-DB des Zusatzauftrags = 118,00 − 99,50 = 18,50 € > 0. Bei freier Kapazität und positivem Stück-DB steigt das Betriebsergebnis; der Auftrag ist anzunehmen.',
    sourceRef: 'BW Abitur 2019 A1 TA 6 · FibuFlow originär',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'a',
      options: [
        {
          id: 'a',
          label:
            'Ja – freie Kapazität (1.500 Stk.) vorhanden und positiver Stück-DB von 18,50 €/Stk.',
        },
        {
          id: 'b',
          label: 'Nein – der Preis 118,00 € liegt unter dem bisherigen Verkaufspreis von 145,00 €.',
        },
        {
          id: 'c',
          label: 'Nein – die freien 1.500 Stück reichen für 1.000 Stück nicht aus.',
        },
        {
          id: 'd',
          label: 'Ja – aber nur, wenn der Zusatzauftrag die gesamten Fixkosten allein deckt.',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-abi-01c',
    themeId: THEME,
    title: 'BW Abitur 2019: Steigerung des Betriebsergebnisses',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: `${CARTECH} Nach Annahme des Zusatzauftrags über 1.000 Standard à 118,00 € steigt das Betriebsergebnis. Um wie viel Prozent steigt es gegenüber dem Ergebnis ohne Zusatzauftrag? Ergebnis in Prozent.`,
    explanation:
      'Betriebsergebnis ohne Zusatzauftrag = 185.000,00 €. Zusatz-DB = 1.000 · (118,00 − 99,50) = 18.500,00 €. Neues Betriebsergebnis = 203.500,00 €. Steigerung = 18.500,00 / 185.000,00 · 100 = 10 %.',
    sourceRef: 'BW Abitur 2019 A1 TA 6 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 10, unit: '%', tolerance: 0.05, decimals: 2 },
  }),

  numeric({
    id: 'ex-abi-02a',
    themeId: THEME,
    title: 'BW Abitur 2023: Betriebsergebnis bei gleicher Stückzahl',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: `${WEISS} Bei gleicher Stückzahl werden je Typ 150 Stück gefertigt und abgesetzt; der Stundenbedarf liegt dann genau bei 2.700 Stunden. Ermittle das maximale Betriebsergebnis bei dieser gleichen Stückzahl. Ergebnis in Euro.`,
    explanation:
      'Stück-DB EM-50 = 1.600 − 500 = 1.100 €, EM-80 = 2.700 − 600 = 2.100 €, EM-100 = 3.050 − 754 = 2.296 €. Gesamtdeckungsbeitrag = 150 · (1.100 + 2.100 + 2.296) = 824.400,00 €. Betriebsergebnis = 824.400,00 − 750.000,00 = 74.400,00 €.',
    sourceRef: 'BW Abitur 2023 A1 TA 6 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 74_400, unit: '€', tolerance: 1, decimals: 2 },
  }),
  choice({
    id: 'ex-abi-02b',
    themeId: THEME,
    title: 'BW Abitur 2023: Produktionsrangfolge am Engpass',
    difficulty: 'schwer',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: `${WEISS} Aufträge: 200 Stück EM-50, 250 Stück EM-80 und 100 Stück EM-100. Der Stundenbedarf liegt bei 3.200 Stunden und übersteigt die 2.700 Stunden. Welche Produktionsrangfolge nach relativem Deckungsbeitrag ist richtig?`,
    explanation:
      'Stück-DB: EM-50 = 1.100 €, EM-80 = 2.100 €, EM-100 = 2.296 €. Relativer DB je Stunde: EM-80 = 2.100 / 6 = 350 €/h, EM-100 = 2.296 / 7 = 328 €/h, EM-50 = 1.100 / 5 = 220 €/h. Rangfolge: EM-80 → EM-100 → EM-50.',
    sourceRef: 'BW Abitur 2023 A1 TA 6 · FibuFlow originär',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'b',
      options: [
        {
          id: 'a',
          label: 'EM-100 (2.296 €/Stk.) → EM-80 (2.100 €/Stk.) → EM-50 (1.100 €/Stk.)',
        },
        {
          id: 'b',
          label: 'EM-80 (350 €/h) → EM-100 (328 €/h) → EM-50 (220 €/h)',
        },
        {
          id: 'c',
          label: 'EM-50 (220 €/h) → EM-100 (328 €/h) → EM-80 (350 €/h)',
        },
        {
          id: 'd',
          label: 'EM-100 (328 €/h) → EM-80 (350 €/h) → EM-50 (220 €/h)',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-abi-02c',
    themeId: THEME,
    title: 'BW Abitur 2023: optimales Betriebsergebnis am Engpass',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: `${WEISS} Am Engpass werden nach relativem Deckungsbeitrag 250 Stück EM-80, 100 Stück EM-100 und 100 Stück EM-50 gefertigt. Ermittle das optimale Betriebsergebnis. Ergebnis in Euro.`,
    explanation:
      'Stunden: 250 · 6 + 100 · 7 + 100 · 5 = 1.500 + 700 + 500 = 2.700. DB = 250 · 2.100 + 100 · 2.296 + 100 · 1.100 = 525.000 + 229.600 + 110.000 = 864.600,00 €. Betriebsergebnis = 864.600,00 − 750.000,00 = 114.600,00 €.',
    sourceRef: 'BW Abitur 2023 A1 TA 6 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 114_600, unit: '€', tolerance: 1, decimals: 2 },
  }),

  numeric({
    id: 'ex-abi-03a',
    themeId: THEME,
    title: 'BW Abitur 2021: Gesamtkosten Anlage A',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: `${BATTERIES_A} Ermittle die Gesamtkosten von Anlage A pro Jahr. Ergebnis in Euro.`,
    explanation:
      'Kalk. AfA = (1.850.000 − 50.000) / 6 = 300.000,00 €. Kalk. Zinsen = (1.850.000 + 50.000) / 2 · 0,06 = 57.000,00 €. Fixkosten = 300.000 + 57.000 + 144.500 + 220.000 = 721.500,00 €. Variable Kosten = 200.000 + 400.000 + 300.000 = 900.000,00 €. Gesamtkosten = 1.621.500,00 €.',
    sourceRef: 'BW Abitur 2021 A3 TA 1.1–1.2 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 1_621_500, unit: '€', tolerance: 1, decimals: 2 },
  }),
  numeric({
    id: 'ex-abi-03b',
    themeId: THEME,
    title: 'BW Abitur 2021: kritische Auslastungsmenge',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: `${BATTERIES_A} Anlage B hat Fixkosten 651.500,00 €/Jahr und variable Stückkosten 34,00 €. Bei welcher Stückzahl sind die Gesamtkosten beider Anlagen gleich hoch? Ergebnis in Stück.`,
    explanation:
      'Anlage A: Fixkosten 721.500,00 €, variable Stückkosten 900.000 / 30.000 = 30,00 €. Kritische Menge = (651.500 − 721.500) / (30,00 − 34,00) = 70.000 / 4 = 17.500 Stück.',
    sourceRef: 'BW Abitur 2021 A3 TA 1.1–1.2 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 17_500, unit: 'Stk', tolerance: 1, decimals: 0 },
  }),

  numeric({
    id: 'ex-abi-04a',
    themeId: THEME,
    title: 'BW Abitur 2015: Amortisationszeit',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: `${AMORT} Berechne die Amortisationszeit nach der Durchschnittsmethode. Ergebnis in Jahren, auf 2 Nachkommastellen.`,
    explanation:
      'Variable Kosten = 125,00 · 2.400 = 300.000,00 €. AfA = 300.000 / 6 = 50.000,00 €. Gewinn = 510.000 − 125.000 − 300.000 − 50.000 = 35.000,00 €. Rückfluss = 35.000 + 50.000 = 85.000,00 €. Amortisationszeit = 300.000 / 85.000 ≈ 3,53 Jahre.',
    sourceRef: 'BW Abitur 2015 A2 TA 6 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 3.53, unit: 'Jahre', tolerance: 0.02, decimals: 2 },
  }),
  choice({
    id: 'ex-abi-04b',
    themeId: THEME,
    title: 'BW Abitur 2015: Risikobeurteilung der Amortisationszeit',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: `${AMORT} Die Amortisationszeit liegt bei etwa 3,53 Jahren und damit unter der Nutzungsdauer. Welche Risikobeurteilung der Amortisationszeit trifft zu?`,
    explanation:
      'Die Amortisationszeit misst, wie schnell das eingesetzte Kapital zurückfließt. Eine kürzere Amortisationszeit bedeutet ein geringeres Risiko, weil Unsicherheiten späterer Jahre weniger Gewicht haben.',
    sourceRef: 'BW Abitur 2015 A2 TA 6 · FibuFlow originär',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'c',
      options: [
        {
          id: 'a',
          label: 'Die längere Amortisationszeit ist günstiger, weil danach mehr Restnutzung bleibt.',
        },
        {
          id: 'b',
          label: 'Beide Alternativen sind gleich riskant, weil nur der Gewinn zählt.',
        },
        {
          id: 'c',
          label:
            'Die kürzere Amortisationszeit bedeutet ein geringeres Risiko, da das eingesetzte Kapital schneller zurückfließt.',
        },
        {
          id: 'd',
          label: 'Das Risiko sinkt mit steigendem Anschaffungswert, unabhängig von der Amortisationszeit.',
        },
      ],
    },
  }),

  numeric({
    id: 'ex-abi-05a',
    themeId: THEME,
    title: 'BW Abitur 2021: erforderliche Darlehenssumme',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: `${FEST} Welche Darlehenssumme (Nennbetrag) ist erforderlich, damit der Kapitalbedarf zufließt? Ergebnis in Euro.`,
    explanation:
      'Darlehenssumme = Auszahlungsbetrag / Auszahlungskurs = 1.632.000,00 / 0,96 = 1.700.000,00 €.',
    sourceRef: 'BW Abitur 2021 A3 TA 2.2 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 1_700_000, unit: '€', tolerance: 1, decimals: 2 },
  }),
  numeric({
    id: 'ex-abi-05b',
    themeId: THEME,
    title: 'BW Abitur 2021: effektiver Jahreszins',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: `${FEST} Die Darlehenssumme beträgt 1.700.000,00 €. Berechne den effektiven Jahreszins nach der BW-Näherungsformel (Nominalzins + Disagio% / Laufzeit) / Auszahlungskurs × 100. Ergebnis in Prozent.`,
    explanation:
      'Disagio = 4 %. Jährlicher Disagioanteil = 4 % / 5 = 0,8 %. Effektiver Jahreszins = (4 + 0,8) / 96 · 100 = 5 %.',
    sourceRef: 'BW Abitur 2021 A3 TA 2.2 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 5, unit: '%', tolerance: 0.05, decimals: 2 },
  }),

  numeric({
    id: 'ex-abi-06a',
    themeId: THEME,
    title: 'BW Abitur 2023: erforderlicher Darlehensbetrag',
    difficulty: 'leicht',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: `${LEASING} Wie hoch ist der erforderliche Darlehensbetrag (Nennbetrag), damit 220.800,00 € zufließen? Ergebnis in Euro.`,
    explanation:
      'Darlehensbetrag = Anschaffungskosten / Auszahlungskurs = 220.800,00 / 0,96 = 230.000,00 €.',
    sourceRef: 'BW Abitur 2023 A2 TA 4.4 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 230_000, unit: '€', tolerance: 1, decimals: 2 },
  }),
  numeric({
    id: 'ex-abi-06b',
    themeId: THEME,
    title: 'BW Abitur 2023: Liquiditätsbelastung des Darlehens',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: `${LEASING} Der Darlehensbetrag beträgt 230.000,00 €, die jährliche Tilgung 57.500,00 €. Ermittle die gesamte Liquiditätsbelastung des Darlehens (Tilgung + Zinsen) über 4 Jahre. Ergebnis in Euro.`,
    explanation:
      'Jahr 1: 57.500 + 9.200 = 66.700. Jahr 2: 57.500 + 6.900 = 64.400. Jahr 3: 57.500 + 4.600 = 62.100. Jahr 4: 57.500 + 2.300 = 59.800. Summe = 253.000,00 €. Leasing wäre 4 · 0,30 · 220.800 = 264.960,00 €.',
    sourceRef: 'BW Abitur 2023 A2 TA 4.4 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 253_000, unit: '€', tolerance: 1, decimals: 2 },
  }),

  choice({
    id: 'ex-abi-07',
    themeId: THEME,
    title: 'BW Abitur 2018: Mindestbesetzung der AG-Organe',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die AirTec AG hat ein Grundkapital von 20 Mio. € und derzeit 135 Arbeitnehmer; künftig sind etwa 270 Arbeitnehmer geplant. Die Satzung trifft keine abweichende Bestimmung zur Vorstandsgröße. Welche Aussage zur gesetzlichen Mindestbesetzung von Vorstand und Aufsichtsrat trifft zu?',
    explanation:
      'Bei Grundkapital über 3 Mio. € muss der Vorstand aus mindestens zwei Personen bestehen, sofern die Satzung nicht eine Person bestimmt (§ 76 Abs. 2 AktG). Der Aufsichtsrat hat mindestens drei Mitglieder (§ 95 AktG). Arbeitnehmer-Mitbestimmung im Aufsichtsrat greift erst ab 500 Arbeitnehmern; 135 bzw. etwa 270 AN liegen darunter.',
    sourceRef: 'BW Abitur 2018 A3 TA 3.1 · FibuFlow originär',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'a',
      options: [
        {
          id: 'a',
          label:
            'Vorstand mind. 2 Personen (§ 76 Abs. 2 AktG, GK > 3 Mio. €, sofern Satzung nicht 1 bestimmt), Aufsichtsrat mind. 3 Personen (§ 95 AktG), keine Arbeitnehmer-Mitbestimmung da < 500 AN',
        },
        {
          id: 'b',
          label:
            'Vorstand immer genau 1 Person, Aufsichtsrat mind. 3 Personen, Drittelbeteiligung bereits ab 270 AN',
        },
        {
          id: 'c',
          label:
            'Vorstand mind. 2 Personen, Aufsichtsrat genau 1 Person, paritätische Mitbestimmung ab 20 Mio. € Grundkapital',
        },
        {
          id: 'd',
          label:
            'Vorstand und Aufsichtsrat jeweils mind. 5 Personen, Mitbestimmung unabhängig von der Arbeitnehmerzahl',
        },
      ],
    },
  }),

  numeric({
    id: 'ex-abi-08a',
    themeId: THEME,
    title: 'BW Abitur 2019: optimaler Bilanzansatz der Finanzanlagen',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: `${FINANZ} Mit welchem Betrag sind die Aktien zum 31.12.2018 anzusetzen? Ergebnis in Euro.`,
    explanation:
      'Anschaffungskosten = 2.000 · 82,10 = 164.200,00 €. Erwerbsspesen 0,5 % = 821,00 €. AK = 165.021,00 €. Bei nur vorübergehender Wertminderung besteht für Finanzanlagen ein Abwertungswahlrecht (§ 253 Abs. 3 S. 6 HGB). Für den höchstmöglichen Gewinn bleiben die Anschaffungskosten stehen: Bilanzansatz 165.021,00 €.',
    sourceRef: 'BW Abitur 2019 A3 TA 3.2 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 165_021, unit: '€', tolerance: 1, decimals: 2 },
  }),
  choice({
    id: 'ex-abi-08b',
    themeId: THEME,
    title: 'BW Abitur 2019: Bewertungsprinzip der Finanzanlagen',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: `${FINANZ} Die Anschaffungskosten betragen 165.021,00 €. Welches Bewertungsprinzip liegt dem optimalen Ansatz zugrunde?`,
    explanation:
      'Finanzanlagen unterliegen dem gemilderten Niederstwertprinzip. Bei nur vorübergehender Wertminderung dürfen sie nach § 253 Abs. 3 S. 6 HGB abgewertet werden, müssen es aber nicht. Für den höheren Gewinn werden die Anschaffungskosten beibehalten.',
    sourceRef: 'BW Abitur 2019 A3 TA 3.2 · FibuFlow originär',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'b',
      options: [
        {
          id: 'a',
          label:
            'Strenges Niederstwertprinzip: Der niedrigere Kurs muss immer angesetzt werden, auch bei vorübergehender Wertminderung.',
        },
        {
          id: 'b',
          label:
            'Gemildertes Niederstwertprinzip mit Abwertungswahlrecht bei Finanzanlagen nach § 253 Abs. 3 S. 6 HGB – AK werden beibehalten',
        },
        {
          id: 'c',
          label: 'Höchstwertprinzip: Der höhere Kurswert ist zwingend anzusetzen.',
        },
        {
          id: 'd',
          label: 'Die Aktien sind zum Nennwert der emittierenden AG zu bilanzieren.',
        },
      ],
    },
  }),

  numeric({
    id: 'ex-abi-09a',
    themeId: THEME,
    title: 'BW Abitur 2020: Anschaffungskosten des LKW',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: `${LKW} Ermittle die aktivierungspflichtigen Anschaffungskosten nach § 255 HGB. Ergebnis in Euro.`,
    explanation:
      'Nach Rabatt: 88.000,00 · 0,90 = 79.200,00 €. Zulassung 200,00 €. Anhängerkupplung netto 2.380,00 / 1,19 = 2.000,00 €. Kühlaggregat 2.600,00 €. Versicherung, Tankfüllung und Kfz-Steuer gehören nicht zu den Anschaffungskosten. AK = 79.200 + 200 + 2.000 + 2.600 = 84.000,00 €.',
    sourceRef: 'BW Abitur 2020 A3 TA 2.2 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 84_000, unit: '€', tolerance: 1, decimals: 2 },
  }),
  numeric({
    id: 'ex-abi-09b',
    themeId: THEME,
    title: 'BW Abitur 2020: Bilanzansatz des LKW am 31.12.2019',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: `${LKW} Die Anschaffungskosten betragen 84.000,00 €. Der Monat der Betriebsbereitschaft zählt voll. Ermittle den Bilanzansatz zum 31.12.2019. Ergebnis in Euro.`,
    explanation:
      'April bis Dezember = 9 Monate. Zeitanteilige AfA = 84.000,00 / 9 · 9/12 = 7.000,00 €. Bilanzansatz = 84.000,00 − 7.000,00 = 77.000,00 €.',
    sourceRef: 'BW Abitur 2020 A3 TA 2.2 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 77_000, unit: '€', tolerance: 1, decimals: 2 },
  }),

  numeric({
    id: 'ex-abi-10a',
    themeId: THEME,
    title: 'BW Abitur 2016: Umsatzrentabilität',
    difficulty: 'leicht',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Jahresüberschuss 32 Mio. €, Umsatzerlöse 400 Mio. €. Der Branchendurchschnitt der Umsatzrentabilität liegt bei 5 %. Berechne die Umsatzrentabilität. Ergebnis in Prozent.',
    explanation:
      'Umsatzrentabilität = Jahresüberschuss / Umsatzerlöse · 100 = 32 / 400 · 100 = 8 %. Von 100 € Umsatz bleiben 8 € Jahresüberschuss.',
    sourceRef: 'BW Abitur 2016 A3 TA 2.4 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 8, unit: '%', tolerance: 0.05, decimals: 2 },
  }),
  choice({
    id: 'ex-abi-10b',
    themeId: THEME,
    title: 'BW Abitur 2016: Umsatzrentabilität im Branchenvergleich',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Umsatzrentabilität beträgt 8 %. Der Branchendurchschnitt liegt bei 5 %. Wie ist die Kennzahl gegenüber dem Branchendurchschnitt einzuordnen?',
    explanation:
      '8 % Umsatzrentabilität heißt: Von 100 € Umsatz bleiben 8 € Gewinn. Die Branche kommt auf 5 € je 100 € Umsatz. Das Unternehmen liegt damit über dem Branchendurchschnitt.',
    sourceRef: 'BW Abitur 2016 A3 TA 2.4 · FibuFlow originär',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'a',
      options: [
        {
          id: 'a',
          label:
            'Überdurchschnittlich – pro 100 € Umsatz bleiben 8 € Gewinn statt 5 € im Branchendurchschnitt',
        },
        {
          id: 'b',
          label: 'Unterdurchschnittlich – 8 % liegen unter dem Branchendurchschnitt von 5 %.',
        },
        {
          id: 'c',
          label: 'Durchschnittlich – 8 % und 5 % gelten beide als branchenüblich.',
        },
        {
          id: 'd',
          label: 'Nicht vergleichbar – die Umsatzrentabilität darf nie mit der Branche verglichen werden.',
        },
      ],
    },
  }),
]
