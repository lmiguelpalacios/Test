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

/**
 * Originäre, schlüsselreife Übungen zu ausgewählten BWL-Teilaufgaben
 * schriftlicher Abiturprüfungen am Wirtschaftsgymnasium Baden-Württemberg.
 * Sachverhalte sind neu formuliert; die Zahlen führen zu den geprüften Lösungen.
 */
export const ABITUR_CATALOG_EXERCISES: CatalogExercise[] = [
  numeric({
    id: 'ex-abi-01a',
    themeId: THEME,
    title: 'CarTech KG: Betriebsergebnis vor Zusatzauftrag',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die CarTech KG fertigt die Anhängerkupplung AK-200. Für die laufende Periode gelten: Nettoverkaufspreis 85,00 €/Stück, variable Stückkosten 52,00 €/Stück, Absatz 10.000 Stück, Fixkosten 145.000,00 €. Die Kapazität liegt bei 11.500 Stück. Ermittle das Betriebsergebnis vor einem möglichen Zusatzauftrag. Ergebnis in Euro.',
    explanation:
      'Stückdeckungsbeitrag db = 85,00 € − 52,00 € = 33,00 €. Gesamtdeckungsbeitrag DB = 33,00 € · 10.000 = 330.000,00 €. Betriebsergebnis = 330.000,00 € − 145.000,00 € = 185.000,00 €.',
    sourceRef: 'BW Abitur 2019 A1 TA 6 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 185_000, unit: '€', tolerance: 1, decimals: 2 },
  }),
  choice({
    id: 'ex-abi-01b',
    themeId: THEME,
    title: 'CarTech KG: Zusatzauftrag annehmen?',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Dieselbe CarTech KG (Kapazität 11.500 Stück, bisheriger Absatz 10.000 Stück, variable Stückkosten 52,00 €) erhält einen Zusatzauftrag über 1.000 Stück zum Nettopreis 70,50 €/Stück. Die Fixkosten bleiben unverändert. Soll der Zusatzauftrag angenommen werden?',
    explanation:
      'Freie Kapazität = 11.500 − 10.000 = 1.500 Stück, der Auftrag über 1.000 Stück passt hinein. Stückdeckungsbeitrag des Zusatzauftrags = 70,50 € − 52,00 € = 18,50 € > 0. Bei freier Kapazität und positivem Stück-DB steigt das Betriebsergebnis; der Auftrag ist anzunehmen.',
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
          label: 'Nein – der Preis 70,50 € liegt unter dem bisherigen Listenpreis von 85,00 €.',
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
    title: 'CarTech KG: Steigerung des Betriebsergebnisses',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Nach Annahme des Zusatzauftrags steigt das Betriebsergebnis der CarTech KG von 185.000,00 € auf 203.500,00 €. Um wie viel Prozent steigt das Betriebsergebnis? Ergebnis in Prozent.',
    explanation:
      'Absoluter Zuwachs = 203.500,00 € − 185.000,00 € = 18.500,00 €. Das entspricht 1.000 Stück · 18,50 €/Stück. Prozentuale Steigerung = 18.500,00 / 185.000,00 · 100 = 10 %.',
    sourceRef: 'BW Abitur 2019 A1 TA 6 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 10, unit: '%', tolerance: 0.05, decimals: 2 },
  }),

  numeric({
    id: 'ex-abi-02a',
    themeId: THEME,
    title: 'Weiß KG: Betriebsergebnis bei 150 Stück je Typ',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Weiß KG fertigt die Elektromotoren EM-80, EM-100 und EM-50. Stückdeckungsbeiträge: EM-80 = 350,00 €, EM-100 = 410,00 €, EM-50 = 220,00 €. Fixkosten der Periode: 72.600,00 €. Bei gleicher Stückzahl werden je Typ 150 Stück gefertigt und abgesetzt. Ermittle das maximale Betriebsergebnis bei dieser gleichen Stückzahl. Ergebnis in Euro.',
    explanation:
      'Gesamtdeckungsbeitrag = 150 · (350,00 + 410,00 + 220,00) = 150 · 980,00 = 147.000,00 €. Betriebsergebnis = 147.000,00 € − 72.600,00 € = 74.400,00 €.',
    sourceRef: 'BW Abitur 2023 A1 TA 6 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 74_400, unit: '€', tolerance: 1, decimals: 2 },
  }),
  choice({
    id: 'ex-abi-02b',
    themeId: THEME,
    title: 'Weiß KG: Rangfolge am Engpass',
    difficulty: 'schwer',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Am Engpass der Weiß KG gelten dieselben Stückdeckungsbeiträge: EM-80 = 350,00 € bei 1,00 Fertigungsstunde, EM-100 = 410,00 € bei 1,25 Stunden, EM-50 = 220,00 € bei 1,00 Stunde. Welche Rangfolge nach dem relativen Deckungsbeitrag je Engpassstunde ist richtig?',
    explanation:
      'Relativer DB = Stück-DB / Engpassstunden. EM-80: 350,00 / 1,00 = 350 €/h. EM-100: 410,00 / 1,25 = 328 €/h. EM-50: 220,00 / 1,00 = 220 €/h. Rangfolge: EM-80 → EM-100 → EM-50.',
    sourceRef: 'BW Abitur 2023 A1 TA 6 · FibuFlow originär',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'b',
      options: [
        {
          id: 'a',
          label: 'EM-100 (410 €/Stk.) → EM-80 (350 €/Stk.) → EM-50 (220 €/Stk.)',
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
    title: 'Weiß KG: optimales Betriebsergebnis am Engpass',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Weiß KG hat am Engpass 610 Fertigungsstunden. Höchstmengen: EM-80 = 200 Stück (1,00 h, db 350,00 €), EM-100 = 200 Stück (1,25 h, db 410,00 €), EM-50 = 160 Stück (1,00 h, db 220,00 €). Fixkosten 72.600,00 €. Die Rangfolge lautet EM-80 → EM-100 → EM-50. Ermittle das optimale Betriebsergebnis. Ergebnis in Euro.',
    explanation:
      'Zuerst EM-80: 200 · 1,00 h = 200 h, Rest 410 h. Dann EM-100: 200 · 1,25 h = 250 h, Rest 160 h. EM-50: 160 Stück. DB = 200 · 350,00 + 200 · 410,00 + 160 · 220,00 = 70.000 + 82.000 + 35.200 = 187.200,00 €. Betriebsergebnis = 187.200,00 − 72.600,00 = 114.600,00 €.',
    sourceRef: 'BW Abitur 2023 A1 TA 6 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 114_600, unit: '€', tolerance: 1, decimals: 2 },
  }),

  numeric({
    id: 'ex-abi-03a',
    themeId: THEME,
    title: 'Kostenvergleich: Gesamtkosten Anlage A',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Für eine Ersatzinvestition stehen zwei Anlagen zur Wahl. Anlage A: kalkulatorische Abschreibung 280.000,00 €/Jahr, kalkulatorische Zinsen 90.000,00 €/Jahr, sonstige Fixkosten 151.500,00 €/Jahr, variable Kosten 44,00 €/Stück. Geplant sind 25.000 Stück im Jahr. Ermittle die Gesamtkosten von Anlage A pro Jahr. Ergebnis in Euro.',
    explanation:
      'Fixkosten A = 280.000,00 + 90.000,00 + 151.500,00 = 521.500,00 €. Variable Kosten = 44,00 · 25.000 = 1.100.000,00 €. Gesamtkosten A = 521.500,00 + 1.100.000,00 = 1.621.500,00 €.',
    sourceRef: 'BW Abitur 2021 A3 TA 1.1–1.2 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 1_621_500, unit: '€', tolerance: 1, decimals: 2 },
  }),
  numeric({
    id: 'ex-abi-03b',
    themeId: THEME,
    title: 'Kostenvergleich: kritische Auslastungsmenge',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Anlage A hat Fixkosten 521.500,00 €/Jahr und variable Kosten 44,00 €/Stück. Anlage B hat Fixkosten 416.500,00 €/Jahr und variable Kosten 50,00 €/Stück. Bei welcher Stückzahl sind die Gesamtkosten beider Anlagen gleich hoch (kritische Auslastungsmenge)? Ergebnis in Stück.',
    explanation:
      'Kritische Menge = (Fixkosten A − Fixkosten B) / (kv B − kv A) = (521.500,00 − 416.500,00) / (50,00 − 44,00) = 105.000,00 / 6,00 = 17.500 Stück. Probe: 521.500 + 44 · 17.500 = 1.291.500 und 416.500 + 50 · 17.500 = 1.291.500.',
    sourceRef: 'BW Abitur 2021 A3 TA 1.1–1.2 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 17_500, unit: 'Stk', tolerance: 1, decimals: 0 },
  }),

  numeric({
    id: 'ex-abi-04a',
    themeId: THEME,
    title: 'Amortisationszeit Alternative A',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Zwei Investitionsalternativen werden nach der Durchschnittsmethode verglichen. Alternative A: Anschaffungswert 120.000,00 €, Restwert 0,00 €, durchschnittlicher Jahresgewinn 14.000,00 €, kalkulatorische Abschreibung 20.000,00 €/Jahr. Berechne die Amortisationszeit von A. Ergebnis in Jahren, auf 2 Nachkommastellen.',
    explanation:
      'Rückfluss A = Gewinn + Abschreibung = 14.000,00 + 20.000,00 = 34.000,00 €. Amortisationszeit = (120.000,00 − 0,00) / 34.000,00 = 3,529… ≈ 3,53 Jahre.',
    sourceRef: 'BW Abitur 2015 A2 TA 6 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 3.53, unit: 'Jahre', tolerance: 0.02, decimals: 2 },
  }),
  choice({
    id: 'ex-abi-04b',
    themeId: THEME,
    title: 'Amortisation: Risikobeurteilung',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Alternative A amortisiert sich nach 3,53 Jahren, Alternative B nach 4,21 Jahren. Beide Nutzungsdauern liegen darüber. Welche Risikobeurteilung trifft zu?',
    explanation:
      'Die Amortisationszeit misst, wie schnell das eingesetzte Kapital zurückfließt. Eine kürzere Amortisationszeit bedeutet ein geringeres Risiko, weil Unsicherheiten späterer Jahre weniger Gewicht haben. A ist unter diesem Risikomaß vorzuziehen.',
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
    title: 'Festdarlehen: Darlehenssumme bei Disagio',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Ein Unternehmen benötigt für eine Investition 1.615.000,00 € Auszahlung. Die Bank bietet ein Festdarlehen mit 95 % Auszahlung (5 % Disagio) an. Welche Darlehenssumme (Nennbetrag) muss vereinbart werden, damit 1.615.000,00 € zufließen? Ergebnis in Euro.',
    explanation:
      'Nennbetrag = benötigter Betrag / Auszahlungskurs = 1.615.000,00 / 0,95 = 1.700.000,00 €. Das Disagio beträgt 85.000,00 €, die Auszahlung bleibt 1.615.000,00 €.',
    sourceRef: 'BW Abitur 2021 A3 TA 2.2 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 1_700_000, unit: '€', tolerance: 1, decimals: 2 },
  }),
  numeric({
    id: 'ex-abi-05b',
    themeId: THEME,
    title: 'Festdarlehen: effektiver Jahreszins',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Festdarlehen über 1.700.000,00 €, Auszahlung 95 %, Nominalzins 3,75 % p. a., Laufzeit 5 Jahre, Tilgung am Ende der Laufzeit. Berechne den effektiven Jahreszins nach der Näherungsformel (Nominalzins + Disagio/Laufzeit) / Auszahlungskurs. Ergebnis in Prozent.',
    explanation:
      'Disagio = 5 %. Jährlicher Disagioanteil = 5 % / 5 = 1 %. Effektiver Jahreszins = (3,75 % + 1 %) / 0,95 = 4,75 % / 0,95 = 5 %.',
    sourceRef: 'BW Abitur 2021 A3 TA 2.2 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 5, unit: '%', tolerance: 0.05, decimals: 2 },
  }),

  numeric({
    id: 'ex-abi-06a',
    themeId: THEME,
    title: 'Darlehen vs. Leasing: Darlehensbetrag',
    difficulty: 'leicht',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Eine Maschine kostet 230.000,00 € netto und soll vollständig über ein Bankdarlehen finanziert werden. Es gibt keine Anzahlung und kein Disagio. Wie hoch ist der Darlehensbetrag? Ergebnis in Euro.',
    explanation:
      'Ohne Anzahlung und ohne Disagio entspricht der Darlehensbetrag dem Kaufpreis: 230.000,00 €.',
    sourceRef: 'BW Abitur 2023 A2 TA 4.4 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 230_000, unit: '€', tolerance: 1, decimals: 2 },
  }),
  numeric({
    id: 'ex-abi-06b',
    themeId: THEME,
    title: 'Darlehen: gesamte Liquiditätsbelastung über 4 Jahre',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Abzahlungsdarlehen 230.000,00 €, Laufzeit 4 Jahre, jährliche Tilgung 57.500,00 €, Zinssatz 4 % p. a. auf die Restschuld zu Jahresbeginn. Ermittle die gesamte Liquiditätsbelastung (Tilgung + Zinsen) über 4 Jahre. Ergebnis in Euro.',
    explanation:
      'Zinsen: Jahr 1: 230.000 · 0,04 = 9.200; Jahr 2: 172.500 · 0,04 = 6.900; Jahr 3: 115.000 · 0,04 = 4.600; Jahr 4: 57.500 · 0,04 = 2.300. Summe Zinsen = 23.000,00 €. Liquiditätsbelastung = 230.000,00 + 23.000,00 = 253.000,00 €.',
    sourceRef: 'BW Abitur 2023 A2 TA 4.4 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 253_000, unit: '€', tolerance: 1, decimals: 2 },
  }),

  choice({
    id: 'ex-abi-07',
    themeId: THEME,
    title: 'AG-Organe bei Grundkapital über 3 Mio. €',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Eine AG hat ein Grundkapital von 4,2 Mio. € und 320 Arbeitnehmer. Die Satzung trifft keine abweichende Bestimmung zur Größe des Vorstands. Welche Aussage zu Vorstand, Aufsichtsrat und Mitbestimmung trifft zu?',
    explanation:
      'Übersteigt das Grundkapital 3 Mio. €, muss der Vorstand aus mindestens zwei Personen bestehen, sofern die Satzung nicht eine Person bestimmt (§ 76 Abs. 2 AktG). Der Aufsichtsrat hat mindestens drei Mitglieder (§ 95 AktG). Arbeitnehmer-Mitbestimmung im Aufsichtsrat greift erst ab 500 Arbeitnehmern; bei 320 AN entfällt sie.',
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
            'Vorstand immer genau 1 Person, Aufsichtsrat mind. 3 Personen, Drittelbeteiligung ab 320 AN',
        },
        {
          id: 'c',
          label:
            'Vorstand mind. 2 Personen, Aufsichtsrat genau 1 Person, paritätische Mitbestimmung ab 4,2 Mio. € Grundkapital',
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
    title: 'Finanzanlagen: optimaler Bilanzansatz',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Eine AG erwirbt 1.500 Aktien als Finanzanlage. Kaufkurs 108,00 €/Stück, Bankspesen 3.021,00 €. Am Bilanzstichtag liegt der Kurs bei 99,00 €/Stück. Die Wertminderung gilt als voraussichtlich nicht dauernd. Die AG möchte einen möglichst hohen Jahresüberschuss ausweisen. Mit welchem Betrag sind die Aktien anzusetzen? Ergebnis in Euro.',
    explanation:
      'Anschaffungskosten = 1.500 · 108,00 + 3.021,00 = 162.000,00 + 3.021,00 = 165.021,00 €. Bei nur vorübergehender Wertminderung besteht für Finanzanlagen ein Abwertungswahlrecht (§ 253 Abs. 3 S. 6 HGB). Für den höchstmöglichen Gewinn bleiben die Anschaffungskosten stehen: Bilanzansatz 165.021,00 €.',
    sourceRef: 'BW Abitur 2019 A3 TA 3.2 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 165_021, unit: '€', tolerance: 1, decimals: 2 },
  }),
  choice({
    id: 'ex-abi-08b',
    themeId: THEME,
    title: 'Finanzanlagen: Niederstwertprinzip und Wahlrecht',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Dieselben Finanzanlagen: Anschaffungskosten 165.021,00 €, Kurswert darunter, Wertminderung voraussichtlich nicht dauernd, Ziel ist ein möglichst hoher Gewinn. Welche Bewertung trifft zu?',
    explanation:
      'Finanzanlagen unterliegen dem gemilderten Niederstwertprinzip. Bei voraussichtlich dauernder Wertminderung besteht Abschreibungspflicht. Bei nur vorübergehender Wertminderung dürfen Finanzanlagen nach § 253 Abs. 3 S. 6 HGB abgewertet werden, müssen es aber nicht. Für den höheren Gewinn werden die Anschaffungskosten beibehalten.',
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
    title: 'Aktivierungspflichtige Anschaffungskosten',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Eine Maschine wird 2019 angeschafft. Listenpreis netto 90.000,00 €, Liefererrabatt 10 %, Skonto 2 % auf den Betrag nach Rabatt (gezogen), Transport netto 3.120,00 €, Montage netto 1.500,00 €. Abziehbare Vorsteuer und ein Wartungsvertrag gehören nicht zu den Anschaffungskosten. Ermittle die aktivierungspflichtigen Anschaffungskosten. Ergebnis in Euro.',
    explanation:
      'Nach Rabatt: 90.000,00 · 0,90 = 81.000,00 €. Nach Skonto: 81.000,00 · 0,98 = 79.380,00 €. Zuzüglich Nebenkosten: 79.380,00 + 3.120,00 + 1.500,00 = 84.000,00 €.',
    sourceRef: 'BW Abitur 2020 A3 TA 2.2 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 84_000, unit: '€', tolerance: 1, decimals: 2 },
  }),
  numeric({
    id: 'ex-abi-09b',
    themeId: THEME,
    title: 'Bilanzansatz der Maschine am 31.12.2019',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Dieselbe Maschine: Anschaffungskosten 84.000,00 €, betriebsbereit am 12.03.2019, Nutzungsdauer 10 Jahre, lineare Abschreibung, Restwert 0. Der Monat der Betriebsbereitschaft zählt voll. Ermittle den Bilanzansatz am 31.12.2019. Ergebnis in Euro.',
    explanation:
      'Jahres-AfA = 84.000,00 / 10 = 8.400,00 €. März bis Dezember = 10 Monate. AfA 2019 = 8.400,00 · 10/12 = 7.000,00 €. Bilanzansatz = 84.000,00 − 7.000,00 = 77.000,00 €.',
    sourceRef: 'BW Abitur 2020 A3 TA 2.2 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 77_000, unit: '€', tolerance: 1, decimals: 2 },
  }),

  numeric({
    id: 'ex-abi-10a',
    themeId: THEME,
    title: 'Umsatzrentabilität berechnen',
    difficulty: 'leicht',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Aus dem Jahresabschluss ergeben sich Umsatzerlöse von 1.250.000,00 € und ein Jahresüberschuss von 100.000,00 €. Berechne die Umsatzrentabilität. Ergebnis in Prozent.',
    explanation:
      'Umsatzrentabilität = Jahresüberschuss / Umsatzerlöse · 100 = 100.000,00 / 1.250.000,00 · 100 = 8 %.',
    sourceRef: 'BW Abitur 2016 A3 TA 2.4 · FibuFlow originär',
    relevantAccounts: [],
    expectedNumeric: { value: 8, unit: '%', tolerance: 0.05, decimals: 2 },
  }),
  choice({
    id: 'ex-abi-10b',
    themeId: THEME,
    title: 'Umsatzrentabilität im Branchenvergleich',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Umsatzrentabilität beträgt 8 %. Der Branchendurchschnitt liegt bei 5 %. Wie ist die Kennzahl zu beurteilen?',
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
