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

/**
 * Originäre key-ready Aufgaben für Kapitel B (Kosten- und Leistungsrechnung).
 * IDs ex-kg-*, ex-ka-*, ex-kk-*, ex-ks-*, ex-kv-*, ex-kd-* kollidieren nicht mit Welle 1.
 */
export const WAVE2_CATALOG_EXERCISES: CatalogExercise[] = [
  // ——— klr-grundlagen ———
  choice({
    id: 'ex-kg-01',
    themeId: 'klr-grundlagen',
    title: 'Rechnungskreis I und II zuordnen',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Alpenholz GmbH führt Finanzbuchhaltung und Kostenrechnung getrennt. Welche Aussage zu den Rechnungskreisen trifft zu?',
    explanation:
      'Rechnungskreis I ist die Finanzbuchhaltung (externes Rechnungswesen) mit Aufwand und Ertrag. Rechnungskreis II ist die Kosten- und Leistungsrechnung (internes Rechnungswesen) mit Kosten und Leistungen.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Rechnungskreis I/II',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'b',
      options: [
        {
          id: 'a',
          label: 'Rechnungskreis I erfasst Kosten und Leistungen, Rechnungskreis II Aufwand und Ertrag.',
        },
        {
          id: 'b',
          label:
            'Rechnungskreis I ist die Finanzbuchhaltung mit Aufwand und Ertrag, Rechnungskreis II die KLR mit Kosten und Leistungen.',
        },
        {
          id: 'c',
          label: 'Beide Rechnungskreise erfassen ausschließlich Einzahlungen und Auszahlungen.',
        },
        {
          id: 'd',
          label: 'Rechnungskreis II dient nur der Umsatzsteuer-Voranmeldung.',
        },
      ],
    },
  }),
  choice({
    id: 'ex-kg-02',
    themeId: 'klr-grundlagen',
    title: 'Betriebsmiete bar zuordnen',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Seeblick KG zahlt die Betriebsmiete der laufenden Periode bar in Höhe von 3.200,00 €. Die Miete ist betriebsbedingt und periodengerecht. Welche Zuordnung trifft zu?',
    explanation:
      'Die Barzahlung mindert die Zahlungsmittel (Auszahlung) und ist Gegenwert für die Raumnutzung (Ausgabe). In der GuV entsteht Aufwand, in der KLR betriebsbedingte Kosten. Der Vorgang ist daher Auszahlung, Ausgabe, Aufwand und Kosten.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Auszahlung/Ausgabe/Aufwand/Kosten',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'c',
      options: [
        { id: 'a', label: 'Nur Auszahlung, sonst keine der übrigen Größen' },
        { id: 'b', label: 'Auszahlung und Ausgabe, aber weder Aufwand noch Kosten' },
        { id: 'c', label: 'Auszahlung, Ausgabe, Aufwand und Kosten' },
        { id: 'd', label: 'Aufwand und Kosten, aber keine Auszahlung' },
      ],
    },
  }),
  choice({
    id: 'ex-kg-03',
    themeId: 'klr-grundlagen',
    title: 'Maschinenkauf auf Ziel im Kaufmonat',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Seeblick KG kauft am 04.03. eine Fertigungsmaschine auf Ziel für 24.000,00 €. Die Zahlung erfolgt erst im April. Im März wird die Maschine aktiviert; Abschreibungen beginnen erst ab April. Wie ist der Kauf im März zuzuordnen?',
    explanation:
      'Durch den Zielkauf entsteht eine Verbindlichkeit für den Anlagenzugang: Ausgabe ja, Auszahlung im März nein. Weil aktiviert wird, entsteht im März weder Aufwand noch Kosten. Aufwand (bilanzielle AfA) und Kosten (kalkulatorische AfA) fallen erst in den Nutzungsperioden an.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Zielkauf Anlagevermögen',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'a',
      options: [
        {
          id: 'a',
          label: 'Ausgabe, aber keine Auszahlung, kein Aufwand und keine Kosten',
        },
        {
          id: 'b',
          label: 'Auszahlung, Ausgabe, Aufwand und Kosten in voller Höhe',
        },
        {
          id: 'c',
          label: 'Nur Aufwand und Kosten, weil die Maschine dem Betrieb dient',
        },
        {
          id: 'd',
          label: 'Weder Ausgabe noch Auszahlung, weil noch nicht bezahlt wurde',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-kg-04',
    themeId: 'klr-grundlagen',
    title: 'Summe der Kosten aus Geschäftsfällen',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Werkstatt Lindenhof, Periode März (alle Beträge ohne USt): (1) Löhne der Werkstatt bar 18.400,00 €, betriebsbedingt. (2) Rohstoffe auf Ziel 7.200,00 €, im März vollständig verbraucht. (3) Tilgung eines Bankdarlehens 5.000,00 €. (4) Private Krankenversicherung der Inhaberin bar 1.150,00 €. (5) Betriebsstrom bar 960,00 €. Bestandsveränderungen = 0,00 €. Wie hoch ist die Summe der Kosten im März in Euro?',
    explanation:
      'Kosten sind nur der betriebsbedingte Werteverzehr: Löhne 18.400,00 € + Rohstoffverbrauch 7.200,00 € + Betriebsstrom 960,00 € = 26.560,00 €. Die Darlehenstilgung ist Auszahlung ohne Kosten. Die private Krankenversicherung ist nicht betriebsbedingt und daher keine Kosten.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Kosten aus Geschäftsfällen',
    relevantAccounts: [],
    expectedNumeric: { value: 26_560, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  choice({
    id: 'ex-kg-05',
    themeId: 'klr-grundlagen',
    title: 'Verkauf auf Ziel: Einzahlung oder Einnahme',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Hafenblick Manufaktur verkauft im Juni Erzeugnisse auf Ziel für 9.800,00 €. Der Kunde zahlt erst im Juli. Der Verkauf ist betriebsbedingt und periodengerecht. Welche Zuordnung trifft für den Juni zu?',
    explanation:
      'Der Zielverkauf begründet eine Forderung: Einnahme ja, Einzahlung im Juni nein. Der betriebsbedingte Wertzuwachs ist Ertrag und Leistung. Die Einzahlung folgt erst mit dem Zahlungseingang im Juli.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Einzahlung/Einnahme/Ertrag/Leistung',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'd',
      options: [
        { id: 'a', label: 'Einzahlung, Einnahme, Ertrag und Leistung' },
        { id: 'b', label: 'Nur Einzahlung, weil ein Verkauf vorliegt' },
        { id: 'c', label: 'Weder Einnahme noch Ertrag, weil noch nicht gezahlt wurde' },
        {
          id: 'd',
          label: 'Einnahme, Ertrag und Leistung, aber keine Einzahlung',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-kg-06',
    themeId: 'klr-grundlagen',
    title: 'Summe der Leistungen der Periode',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Hafenblick Manufaktur, Periode Juni (alle Beträge ohne USt): (1) Barverkauf von Erzeugnissen 14.200,00 €. (2) Verkauf von Erzeugnissen auf Ziel 6.800,00 €. (3) Aufnahme eines Bankdarlehens 20.000,00 €. (4) Zinsertrag aus einem betriebsfremden Sparbuch 340,00 € (neutraler Ertrag). (5) Bestandsmehrung fertige Erzeugnisse 2.150,00 €. Bestandsveränderung unfertige Erzeugnisse = 0,00 €. Wie hoch ist die Summe der Leistungen im Juni in Euro?',
    explanation:
      'Leistungen sind der betriebsbedingte Wertzuwachs: Barverkauf 14.200,00 € + Zielverkauf 6.800,00 € + Bestandsmehrung FE 2.150,00 € = 23.150,00 €. Die Darlehensaufnahme ist Einzahlung ohne Leistung. Der Sparbuchzins ist neutraler Ertrag und keine Leistung.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Leistungen aus Geschäftsfällen',
    relevantAccounts: [],
    expectedNumeric: { value: 23_150, unit: '€', tolerance: 0.01, decimals: 2 },
  }),

  // ——— klr-abgrenzung ———
  numeric({
    id: 'ex-ka-01',
    themeId: 'klr-abgrenzung',
    title: 'Kosten aus GuV-Aufwand ableiten',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Kupferwerk Nord: GuV-Aufwand 520.000,00 €, davon betriebsfremd 18.000,00 € und periodenfremd 7.000,00 €. Kalkulatorische AfA 42.000,00 €, bilanzielle AfA 35.000,00 € (Anderskosten). Zusatzkosten Unternehmerlohn 48.000,00 €. Weitere Anders- oder Zusatzkosten sowie weitere neutrale Aufwendungen = 0,00 €. Wie hoch sind die Kosten der Periode in Euro?',
    explanation:
      'Neutrale Aufwendungen = 18.000,00 € + 7.000,00 € = 25.000,00 €. Anderskosten = 42.000,00 € − 35.000,00 € = 7.000,00 €. Kosten = Aufwand − neutrale Aufwendungen + Anderskosten + Zusatzkosten = 520.000,00 € − 25.000,00 € + 7.000,00 € + 48.000,00 € = 550.000,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Aufwand zu Kosten',
    relevantAccounts: [],
    expectedNumeric: { value: 550_000, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  choice({
    id: 'ex-ka-02',
    themeId: 'klr-abgrenzung',
    title: 'Zusatzkosten erkennen',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Welche Größe gehört zu den Zusatzkosten der Abgrenzungsrechnung?',
    explanation:
      'Zusatzkosten haben keinen entsprechenden Aufwand in der GuV. Typisch sind kalkulatorischer Unternehmerlohn und kalkulatorische Miete für privat bereitgestellte Räume. Anderskosten haben einen Aufwand, aber in anderer Höhe. Neutrale Aufwendungen sind Aufwand ohne Kosten.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Zusatzkosten',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'b',
      options: [
        {
          id: 'a',
          label: 'Spende an einen Sportverein, die in der GuV als Aufwand steht',
        },
        {
          id: 'b',
          label: 'Kalkulatorischer Unternehmerlohn ohne Gehaltsaufwand in der GuV',
        },
        {
          id: 'c',
          label: 'Periodenfremde Steuernachzahlung des Vorjahres',
        },
        {
          id: 'd',
          label: 'Bilanzielle AfA, die genau der kalkulatorischen AfA entspricht',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-ka-03',
    themeId: 'klr-abgrenzung',
    title: 'Unternehmensergebnis aus GuV-Größen',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Kupferwerk Nord: Leistungen 380.000,00 €, Grundkosten 290.000,00 €, Anderskosten 8.000,00 €, Zusatzkosten Unternehmerlohn 36.000,00 €, neutrale Erträge 12.000,00 €, neutrale Aufwendungen 9.000,00 €. Die Grundkosten entsprechen dem Zweckaufwand. Anders- und Zusatzkosten stehen nicht in der GuV. GuV-Erträge = Leistungen + neutrale Erträge. GuV-Aufwendungen = Grundkosten + neutrale Aufwendungen. Bestandsveränderungen sind in den Leistungen bereits enthalten. Wie hoch ist das Unternehmensergebnis laut GuV in Euro?',
    explanation:
      'GuV-Erträge = 380.000,00 € + 12.000,00 € = 392.000,00 €. GuV-Aufwendungen = 290.000,00 € + 9.000,00 € = 299.000,00 €. Unternehmensergebnis = 392.000,00 € − 299.000,00 € = 93.000,00 €. Zum Vergleich: Kosten = 290.000,00 € + 8.000,00 € + 36.000,00 € = 334.000,00 €, Betriebsergebnis = 380.000,00 € − 334.000,00 € = 46.000,00 €, neutrales Ergebnis = 12.000,00 € − 9.000,00 € = 3.000,00 €. Unternehmensergebnis = Betriebsergebnis + neutrales Ergebnis + Anderskosten + Zusatzkosten = 46.000,00 € + 3.000,00 € + 8.000,00 € + 36.000,00 € = 93.000,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Unternehmensergebnis',
    relevantAccounts: [],
    expectedNumeric: { value: 93_000, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  choice({
    id: 'ex-ka-04',
    themeId: 'klr-abgrenzung',
    title: 'Neutralen Aufwand einordnen',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Moorlicht Keramik GmbH spendet 2.400,00 € an einen örtlichen Sportverein. Der Betrag steht als Aufwand in der GuV und ist betriebsfremd. Wie ist die Spende in der Abgrenzungsrechnung zu behandeln?',
    explanation:
      'Betriebsfremde Aufwendungen sind neutrale Aufwendungen: Sie mindern das Unternehmensergebnis, gehören aber nicht zu den Kosten und nicht ins Betriebsergebnis.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · neutrale Aufwendungen',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'c',
      options: [
        { id: 'a', label: 'Als Grundkosten in voller Höhe ansetzen' },
        { id: 'b', label: 'Als Zusatzkosten ohne GuV-Aufwand ansetzen' },
        {
          id: 'c',
          label: 'Als neutralen Aufwand aus den Kosten ausgrenzen',
        },
        { id: 'd', label: 'Als Anderskosten in Höhe der Spende ansetzen' },
      ],
    },
  }),
  numeric({
    id: 'ex-ka-05',
    themeId: 'klr-abgrenzung',
    title: 'Betriebsergebnis aus der Ergebnistabelle',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Moorlicht Keramik GmbH: GuV-Erträge 610.000,00 €, davon neutrale Erträge 22.000,00 €. GuV-Aufwendungen 545.000,00 €, davon neutrale Aufwendungen 19.000,00 €. Kalkulatorische AfA 31.000,00 €, bilanzielle AfA 26.000,00 €. Zusatzkosten: Unternehmerlohn 40.000,00 € und kalkulatorische Miete 12.000,00 €. Weitere Anders- oder Zusatzkosten = 0,00 €. Bestandsveränderungen sind in den GuV-Erträgen bereits enthalten. Wie hoch ist das Betriebsergebnis in Euro?',
    explanation:
      'Leistungen = 610.000,00 € − 22.000,00 € = 588.000,00 €. Zweckaufwand = 545.000,00 € − 19.000,00 € = 526.000,00 €. Anderskosten = 31.000,00 € − 26.000,00 € = 5.000,00 €. Zusatzkosten = 40.000,00 € + 12.000,00 € = 52.000,00 €. Kosten = 526.000,00 € + 5.000,00 € + 52.000,00 € = 583.000,00 €. Betriebsergebnis = Leistungen − Kosten = 588.000,00 € − 583.000,00 € = 5.000,00 €. Neutrales Ergebnis = 22.000,00 € − 19.000,00 € = 3.000,00 €. Unternehmensergebnis laut GuV = 610.000,00 € − 545.000,00 € = 65.000,00 €. Kontrolle: 65.000,00 € − 3.000,00 € − 5.000,00 € − 52.000,00 € = 5.000,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Betriebsergebnis Ergebnistabelle',
    relevantAccounts: [],
    expectedNumeric: { value: 5_000, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  choice({
    id: 'ex-ka-06',
    themeId: 'klr-abgrenzung',
    title: 'Anderskosten der kalkulatorischen AfA',
    difficulty: 'schwer',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die kalkulatorische AfA vom Wiederbeschaffungswert beträgt 42.000,00 €, die bilanzielle AfA 35.000,00 €. Wie ist die Differenz in der Abgrenzungsrechnung einzuordnen?',
    explanation:
      'Anderskosten liegen vor, wenn Aufwand und Kosten derselben Art in unterschiedlicher Höhe angesetzt werden. Die kalkulatorische AfA übersteigt die bilanzielle AfA um 42.000,00 € − 35.000,00 € = 7.000,00 €; dieser Mehrbetrag sind Anderskosten. Zusatzkosten hätten keinen entsprechenden Aufwand.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Anderskosten kalk. AfA',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'a',
      options: [
        {
          id: 'a',
          label: 'Anderskosten 7.000,00 €, weil Kosten und Aufwand der AfA voneinander abweichen',
        },
        {
          id: 'b',
          label: 'Zusatzkosten 42.000,00 €, weil die kalkulatorische AfA nie Aufwand ist',
        },
        {
          id: 'c',
          label: 'Neutraler Aufwand 7.000,00 €, weil die Differenz betriebsfremd ist',
        },
        {
          id: 'd',
          label: 'Grundkosten 35.000,00 € und zusätzlich Zusatzkosten 42.000,00 €',
        },
      ],
    },
  }),

  // ——— klr-kostenanalyse ———
  numeric({
    id: 'ex-kk-01',
    themeId: 'klr-kostenanalyse',
    title: 'Break-even-Menge berechnen',
    difficulty: 'leicht',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Fjordlicht Metallbau: Fixkosten Kf = 48.000,00 €, variable Stückkosten kv = 12,00 €/Stück, Verkaufspreis p = 36,00 €/Stück. Die Kostenfunktion lautet K(x) = Kf + kv · x. Bestandsveränderung = 0 Stück. Wie hoch ist die Break-even-Menge in Stück? Falls nötig auf volle Stück aufrunden.',
    explanation:
      'Stückdeckungsbeitrag db = p − kv = 36,00 € − 12,00 € = 24,00 €/Stück. Break-even-Menge = Kf / db = 48.000,00 € / 24,00 €/Stück = 2.000 Stück. Bei 2.000 Stück gilt Umsatz = Kosten = 72.000,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Break-even-Menge',
    relevantAccounts: [],
    expectedNumeric: { value: 2_000, unit: 'Stück', tolerance: 0, decimals: 0 },
  }),
  numeric({
    id: 'ex-kk-02',
    themeId: 'klr-kostenanalyse',
    title: 'Beschäftigungsgrad in Prozent',
    difficulty: 'leicht',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Fjordlicht Metallbau: Ist-Beschäftigung 7.500 Stück, Kapazität 10.000 Stück. Wie hoch ist der Beschäftigungsgrad in Prozent? Runde auf 1 Nachkommastelle.',
    explanation:
      'Beschäftigungsgrad = Ist-Beschäftigung / Kapazität × 100 = 7.500 / 10.000 × 100 = 75,0 %.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Beschäftigungsgrad',
    relevantAccounts: [],
    expectedNumeric: { value: 75, unit: '%', tolerance: 0.1, decimals: 1 },
  }),
  numeric({
    id: 'ex-kk-03',
    themeId: 'klr-kostenanalyse',
    title: 'Gesamte Stückkosten k ermitteln',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Fjordlicht Metallbau: Fixkosten Kf = 48.000,00 €, variable Stückkosten kv = 12,00 €/Stück, Menge x = 4.000 Stück. K(x) = Kf + kv · x. Wie hoch sind die gesamten Stückkosten k in €/Stück? Runde auf 2 Nachkommastellen.',
    explanation:
      'Gesamtkosten K(4.000) = 48.000,00 € + 12,00 € × 4.000 = 96.000,00 €. Stückkosten k = K / x = 96.000,00 € / 4.000 = 24,00 €/Stück. Davon kf = 12,00 €/Stück und kv = 12,00 €/Stück.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Stückkosten k',
    relevantAccounts: [],
    expectedNumeric: { value: 24, unit: '€/Stück', tolerance: 0.01, decimals: 2 },
  }),
  choice({
    id: 'ex-kk-04',
    themeId: 'klr-kostenanalyse',
    title: 'Sprungfixe Kosten erkennen',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Welcher Fall beschreibt sprungfixe Kosten?',
    explanation:
      'Sprungfixe Kosten bleiben innerhalb eines Beschäftigungsintervalls konstant und steigen erst beim Überschreiten einer Kapazitätsgrenze sprunghaft, etwa wenn eine zweite Schichtmeisterstelle nötig wird. Rein fixe Kosten bleiben über den gesamten Bereich gleich, variable Kosten ändern sich mit jeder Mengeneinheit.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · sprungfixe Kosten',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'c',
      options: [
        {
          id: 'a',
          label: 'Der Fertigungslohn steigt mit jedem zusätzlich gefertigten Stück gleichmäßig.',
        },
        {
          id: 'b',
          label: 'Die Hallenmiete bleibt bei jeder Ausbringungsmenge unverändert.',
        },
        {
          id: 'c',
          label:
            'Bis 4.000 Stück reicht ein Schichtmeister; ab 4.001 Stück muss eine zweite Meisterstelle besetzt werden.',
        },
        {
          id: 'd',
          label: 'Die Materialkosten je Stück bleiben konstant, die Gesamtkosten steigen linear.',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-kk-05',
    themeId: 'klr-kostenanalyse',
    title: 'Langfristige Preisuntergrenze',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Kieselbach Präzision: Fixkosten Kf = 36.000,00 €, variable Stückkosten kv = 9,00 €/Stück, geplante Menge x = 5.000 Stück. K(x) = Kf + kv · x. Bestandsveränderung = 0 Stück. Wie hoch ist die langfristige Preisuntergrenze in €/Stück? Runde auf 2 Nachkommastellen.',
    explanation:
      'Langfristig müssen die vollen Stückkosten gedeckt sein. K(5.000) = 36.000,00 € + 9,00 € × 5.000 = 81.000,00 €. Langfristige Preisuntergrenze = k = 81.000,00 € / 5.000 = 16,20 €/Stück. Die kurzfristige Preisuntergrenze läge bei kv = 9,00 €/Stück.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · langfristige Preisuntergrenze',
    relevantAccounts: [],
    expectedNumeric: { value: 16.2, unit: '€/Stück', tolerance: 0.01, decimals: 2 },
  }),
  choice({
    id: 'ex-kk-06',
    themeId: 'klr-kostenanalyse',
    title: 'Kurzfristige Preisuntergrenze deuten',
    difficulty: 'schwer',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Kieselbach Präzision hat kv = 9,00 €/Stück und bei 5.000 Stück gesamte Stückkosten k = 16,20 €/Stück. Welche Aussage zur kurzfristigen Preisuntergrenze trifft zu?',
    explanation:
      'Kurzfristig sind die Fixkosten bereits angefallen. Die kurzfristige Preisuntergrenze liegt daher bei den variablen Stückkosten kv = 9,00 €/Stück. Ein Preis zwischen 9,00 € und 16,20 € deckt die variablen Kosten und liefert einen positiven Deckungsbeitrag zu den Fixkosten. Die langfristige Preisuntergrenze bleibt k = 16,20 €/Stück.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · kurzfristige Preisuntergrenze',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'b',
      options: [
        {
          id: 'a',
          label: 'Sie liegt bei k = 16,20 €/Stück, weil Fixkosten immer mitverdient werden müssen.',
        },
        {
          id: 'b',
          label:
            'Sie liegt bei kv = 9,00 €/Stück; ein höherer Preis deckt zusätzlich einen Teil der Fixkosten.',
        },
        {
          id: 'c',
          label: 'Sie liegt bei kf = 7,20 €/Stück, weil nur die Fixkosten kurzfristig zählen.',
        },
        {
          id: 'd',
          label: 'Sie liegt bei 0,00 €/Stück, weil kurzfristig jeder Auftrag angenommen werden muss.',
        },
      ],
    },
  }),

  // ——— klr-kostenarten-stellen ———
  numeric({
    id: 'ex-ks-01',
    themeId: 'klr-kostenarten-stellen',
    title: 'MGK-Zuschlagssatz aus Ist-Werten',
    difficulty: 'leicht',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Tannenried Formenbau: Fertigungsmaterial FM = 80.000,00 €, Materialgemeinkosten Ist MGK-Ist = 24.000,00 €. Bestandsveränderung Rohstoffe = 0,00 €. Wie hoch ist der Ist-Zuschlagssatz MGK in Prozent? Runde auf 1 Nachkommastelle.',
    explanation:
      'MGK-Satz = MGK-Ist / FM × 100 = 24.000,00 € / 80.000,00 € × 100 = 30,0 %.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · MGK-Zuschlagssatz',
    relevantAccounts: [],
    expectedNumeric: { value: 30, unit: '%', tolerance: 0.1, decimals: 1 },
  }),
  choice({
    id: 'ex-ks-02',
    themeId: 'klr-kostenarten-stellen',
    title: 'Sondereinzelkosten der Fertigung zuordnen',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Tannenried Formenbau fertigt ein Spezialgehäuse und lässt dafür ein nur für diesen Auftrag nutzbares Presswerkzeug für 1.850,00 € anfertigen. Wie ist das Werkzeug in der Kostenartenrechnung einzuordnen?',
    explanation:
      'Kosten, die einem Auftrag direkt zurechenbar sind, aber nicht zu Fertigungsmaterial oder Fertigungslohn gehören, sind Sondereinzelkosten der Fertigung (SEKF). Ein auftragsspezifisches Presswerkzeug ist weder Gemeinkosten noch Sondereinzelkosten des Vertriebs.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · SEKF',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'd',
      options: [
        { id: 'a', label: 'Fertigungsgemeinkosten, weil Werkzeuge immer Gemeinkosten sind' },
        { id: 'b', label: 'Sondereinzelkosten des Vertriebs, weil der Auftrag kundenspezifisch ist' },
        { id: 'c', label: 'Unechte Materialgemeinkosten, weil das Werkzeug Hilfsstoff ist' },
        {
          id: 'd',
          label: 'Sondereinzelkosten der Fertigung, weil das Werkzeug nur diesem Auftrag dient',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-ks-03',
    themeId: 'klr-kostenarten-stellen',
    title: 'Herstellkosten des Umsatzes aus HKE',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Tannenried Formenbau: Herstellkosten der Erzeugung HKE = 200.000,00 €. Bestandsmehrung fertige Erzeugnisse = 15.000,00 €. Bestandsminderung unfertige Erzeugnisse = 5.000,00 €. Bestandsveränderung unfertige Erzeugnisse Mehrung = 0,00 €, Bestandsveränderung fertige Erzeugnisse Minderung = 0,00 €. Wie hoch sind die Herstellkosten des Umsatzes HKU in Euro?',
    explanation:
      'HKU = HKE − Bestandsmehrungen + Bestandsminderungen = 200.000,00 € − 15.000,00 € + 5.000,00 € = 190.000,00 €. Die Mehrung der fertigen Erzeugnisse wurde erzeugt, aber nicht verkauft; die Minderung der unfertigen Erzeugnisse erhöht den Umsatz zu Herstellkosten.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · HKE und HKU',
    relevantAccounts: [],
    expectedNumeric: { value: 190_000, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-ks-04',
    themeId: 'klr-kostenarten-stellen',
    title: 'Unterdeckung der Materialgemeinkosten',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Tannenried Formenbau verrechnet Normal-MGK von 22.000,00 €. Die Ist-MGK betragen 24.000,00 €. Wie hoch ist die Unterdeckung der Materialgemeinkosten in Euro?',
    explanation:
      'Ist-Gemeinkosten 24.000,00 € − verrechnete Normal-Gemeinkosten 22.000,00 € = 2.000,00 € Unterdeckung. Eine Überdeckung läge vor, wenn die Normal-MGK über den Ist-MGK lägen.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Kostenunterdeckung',
    relevantAccounts: [],
    expectedNumeric: { value: 2_000, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-ks-05',
    themeId: 'klr-kostenarten-stellen',
    title: 'VtGK-Zuschlagssatz auf Herstellkosten',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Uferlicht Verpackung: Vertriebsgemeinkosten VtGK = 27.000,00 €. Zuschlagsgrundlage sind die Herstellkosten des Umsatzes HKU = 180.000,00 €. Bestandsveränderungen sind in den HKU bereits berücksichtigt. Wie hoch ist der VtGK-Zuschlagssatz in Prozent? Runde auf 1 Nachkommastelle.',
    explanation:
      'VtGK-Satz = VtGK / HKU × 100 = 27.000,00 € / 180.000,00 € × 100 = 15,0 %.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · VtGK-Zuschlagssatz',
    relevantAccounts: [],
    expectedNumeric: { value: 15, unit: '%', tolerance: 0.1, decimals: 1 },
  }),
  choice({
    id: 'ex-ks-06',
    themeId: 'klr-kostenarten-stellen',
    title: 'Unechte Gemeinkosten erkennen',
    difficulty: 'schwer',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Welche Kosten sind unechte Gemeinkosten?',
    explanation:
      'Unechte Gemeinkosten wären einem Kostenträger technisch zurechenbar, werden aus Wirtschaftlichkeitsgründen aber als Gemeinkosten behandelt, etwa Hilfsstoffe mit geringem Wert. Echte Gemeinkosten lassen sich einem einzelnen Erzeugnis nicht sinnvoll zurechnen, etwa das Gehalt der Werkleitung. Fertigungsmaterial und Fertigungslöhne sind Einzelkosten.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · echte/unechte Gemeinkosten',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'a',
      options: [
        {
          id: 'a',
          label:
            'Schrauben und Kleinteile, die je Stück messbar wären, aber wegen des geringen Werts über den BAB laufen',
        },
        {
          id: 'b',
          label: 'Das Gehalt der Werkleitung, das keinem einzelnen Erzeugnis zurechenbar ist',
        },
        {
          id: 'c',
          label: 'Das Fertigungsmaterial, das per Stückliste direkt dem Auftrag zugeordnet wird',
        },
        {
          id: 'd',
          label: 'Die Fertigungslöhne laut Akkordschein des einzelnen Auftrags',
        },
      ],
    },
  }),

  // ——— klr-vollkosten ———
  numeric({
    id: 'ex-kv-01',
    themeId: 'klr-vollkosten',
    title: 'Vorwärtskalkulation bis Barverkaufspreis',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Birkenau Antriebstechnik, ein Stück (alle Beträge ohne USt): FM = 40,00 €, MGK 20 % auf FM, FL = 30,00 €, FGK 80 % auf FL, SEKF = 5,00 €. VwGK 10 % auf HK, VtGK 15 % auf HK, SEKV = 3,00 €. Gewinnzuschlag 20 % auf SK. Bestandsveränderung = 0 Stück. Wie hoch ist der Barverkaufspreis in €? Runde auf 2 Nachkommastellen.',
    explanation:
      'MGK = 20 % × 40,00 € = 8,00 €. FGK = 80 % × 30,00 € = 24,00 €. HK = 40,00 + 8,00 + 30,00 + 24,00 + 5,00 = 107,00 €. VwGK = 10 % × 107,00 € = 10,70 €. VtGK = 15 % × 107,00 € = 16,05 €. SK = 107,00 + 10,70 + 16,05 + 3,00 = 136,75 €. Gewinn = 20 % × 136,75 € = 27,35 €. Barverkaufspreis = 136,75 € + 27,35 € = 164,10 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Vorwärtskalkulation Barverkaufspreis',
    relevantAccounts: [],
    expectedNumeric: { value: 164.1, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-kv-02',
    themeId: 'klr-vollkosten',
    title: 'Zielverkaufspreis mit Skonto und Provision',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Birkenau Antriebstechnik: Barverkaufspreis = 164,10 €. Kundenskonto 3 % im Hundert und Vertreterprovision 2 % im Hundert, beide vom Zielverkaufspreis. Kundenrabatt = 0 %. Wie hoch ist der Zielverkaufspreis in €? Runde kaufmännisch auf 2 Nachkommastellen.',
    explanation:
      'Skonto und Provision zusammen 5 % im Hundert vom Zielverkaufspreis. Barverkaufspreis = Zielverkaufspreis × (1 − 0,05) = Zielverkaufspreis × 0,95. Zielverkaufspreis = 164,10 € / 0,95 = 172,7368… €, kaufmännisch gerundet 172,74 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Zielverkaufspreis im Hundert',
    relevantAccounts: [],
    expectedNumeric: { value: 172.74, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-kv-03',
    themeId: 'klr-vollkosten',
    title: 'Listenverkaufspreis netto nach Rabatt',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Birkenau Antriebstechnik: Zielverkaufspreis = 172,74 €. Kundenrabatt 10 % im Hundert vom Listenverkaufspreis netto. Wie hoch ist der Listenverkaufspreis netto in €? Runde kaufmännisch auf 2 Nachkommastellen.',
    explanation:
      'Zielverkaufspreis = Listenverkaufspreis netto × (1 − 0,10) = Listenverkaufspreis netto × 0,90. Listenverkaufspreis netto = 172,74 € / 0,90 = 191,9333… €, kaufmännisch gerundet 191,93 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Listenverkaufspreis im Hundert',
    relevantAccounts: [],
    expectedNumeric: { value: 191.93, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  choice({
    id: 'ex-kv-04',
    themeId: 'klr-vollkosten',
    title: 'Vorkalkulation von Nachkalkulation unterscheiden',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Silberkamm Optik GmbH kalkuliert einen Auftrag mit geplanten Material- und Lohnsätzen, bevor die Fertigung beginnt. Welche Kalkulationsart liegt vor?',
    explanation:
      'Die Vorkalkulation ermittelt vor Fertigungsbeginn die voraussichtlichen Selbstkosten und den Angebotspreis mit Plan- bzw. Normalwerten. Die Nachkalkulation setzt nach Fertigstellung die Ist-Kosten an. Die Differenzkalkulation ermittelt den Erfolg als Unterschied zwischen Erlös und Selbstkosten.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Vor- und Nachkalkulation',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'a',
      options: [
        {
          id: 'a',
          label: 'Vorkalkulation mit Plan- bzw. Normalwerten vor Fertigungsbeginn',
        },
        {
          id: 'b',
          label: 'Nachkalkulation mit Ist-Kosten nach Fertigstellung',
        },
        {
          id: 'c',
          label: 'Differenzkalkulation allein aus dem erzielten Verkaufspreis',
        },
        {
          id: 'd',
          label: 'Reine Divisionskalkulation ohne Zuschlagssätze und ohne Zeitpunktbezug',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-kv-05',
    themeId: 'klr-vollkosten',
    title: 'Rückwärtskalkulation zum Barverkaufspreis',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Silberkamm Optik: Listenverkaufspreis netto = 250,00 €. Kundenrabatt 10 % im Hundert vom Listenverkaufspreis netto. Kundenskonto 2 % im Hundert und Vertreterprovision 3 % im Hundert, beide vom Zielverkaufspreis. Wie hoch ist der Barverkaufspreis in €? Runde auf 2 Nachkommastellen.',
    explanation:
      'Zielverkaufspreis = 250,00 € × (1 − 0,10) = 225,00 €. Skonto und Provision zusammen 5 % im Hundert. Barverkaufspreis = 225,00 € × (1 − 0,05) = 225,00 € × 0,95 = 213,75 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Rückwärtskalkulation',
    relevantAccounts: [],
    expectedNumeric: { value: 213.75, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  choice({
    id: 'ex-kv-06',
    themeId: 'klr-vollkosten',
    title: 'Differenzkalkulation erkennen',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Nach Fertigstellung kennt Silberkamm Optik den tatsächlich erzielten Barverkaufspreis 198,40 € und die Ist-Selbstkosten 171,20 €. Der Gewinn wird als Unterschied dieser beiden Größen ermittelt. Welche Kalkulationsart beschreibt das?',
    explanation:
      'Die Differenzkalkulation ermittelt den Stückerfolg als Differenz aus erzieltem Verkaufspreis und Selbstkosten: 198,40 € − 171,20 € = 27,20 €. Sie wird typischerweise in der Nachkalkulation verwendet. Die Vorwärtskalkulation baut den Preis aus Kosten plus Gewinnzuschlag auf.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Differenzkalkulation',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'c',
      options: [
        {
          id: 'a',
          label: 'Vorwärtskalkulation, weil zuerst der Gewinnzuschlag auf die SK gelegt wird',
        },
        {
          id: 'b',
          label: 'Rückwärtskalkulation vom Listenpreis zum Barverkaufspreis',
        },
        {
          id: 'c',
          label: 'Differenzkalkulation: Gewinn = erzielter Barverkaufspreis − Ist-Selbstkosten',
        },
        {
          id: 'd',
          label: 'Zuschlagskalkulation nur mit MGK- und FGK-Sätzen ohne Gewinnermittlung',
        },
      ],
    },
  }),

  // ——— klr-deckungsbeitrag ———
  numeric({
    id: 'ex-kd-01',
    themeId: 'klr-deckungsbeitrag',
    title: 'Stückdeckungsbeitrag berechnen',
    difficulty: 'leicht',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Nordkai Sensorik: Verkaufspreis p = 25,00 €/Stück, variable Stückkosten kv = 15,00 €/Stück. Bestandsveränderung = 0 Stück. Wie hoch ist der Stückdeckungsbeitrag db in €/Stück? Runde auf 2 Nachkommastellen.',
    explanation:
      'db = p − kv = 25,00 €/Stück − 15,00 €/Stück = 10,00 €/Stück.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Stückdeckungsbeitrag',
    relevantAccounts: [],
    expectedNumeric: { value: 10, unit: '€/Stück', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-kd-02',
    themeId: 'klr-deckungsbeitrag',
    title: 'Break-even über den Deckungsbeitrag',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Nordkai Sensorik: Stückdeckungsbeitrag db = 10,00 €/Stück, Fixkosten = 40.000,00 €. Bestandsveränderung = 0 Stück. Wie hoch ist die Break-even-Menge in Stück? Falls nötig auf volle Stück aufrunden.',
    explanation:
      'Break-even-Menge = Fixkosten / db = 40.000,00 € / 10,00 €/Stück = 4.000 Stück. Bei 4.000 Stück deckt der Gesamtdeckungsbeitrag 40.000,00 € genau die Fixkosten.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Break-even Deckungsbeitrag',
    relevantAccounts: [],
    expectedNumeric: { value: 4_000, unit: 'Stück', tolerance: 0, decimals: 0 },
  }),
  choice({
    id: 'ex-kd-03',
    themeId: 'klr-deckungsbeitrag',
    title: 'Zusatzauftrag bei freier Kapazität',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Nordkai Sensorik hat freie Kapazität. Ein Zusatzauftrag bietet p = 18,00 €/Stück bei kv = 15,00 €/Stück. Die Fixkosten bleiben unverändert; es wird kein anderer Auftrag verdrängt. Wie ist zu entscheiden?',
    explanation:
      'Bei freier Kapazität zählt nur der zusätzliche Deckungsbeitrag. db = 18,00 € − 15,00 € = 3,00 €/Stück > 0. Der Zusatzauftrag erhöht das Betriebsergebnis und ist anzunehmen, auch wenn der Preis unter dem bisherigen Listenpreis liegt.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Zusatzauftrag freie Kapazität',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'b',
      options: [
        {
          id: 'a',
          label: 'Ablehnen, weil 18,00 € unter den vollen Stückkosten liegen müssen',
        },
        {
          id: 'b',
          label: 'Annehmen, weil db = 3,00 €/Stück positiv ist und die Fixkosten unverändert bleiben',
        },
        {
          id: 'c',
          label: 'Ablehnen, weil jeder Preis unter dem bisherigen Verkaufspreis Verlust bedeutet',
        },
        {
          id: 'd',
          label: 'Annehmen nur, wenn der Zusatzauftrag zusätzlich die gesamten Fixkosten allein deckt',
        },
      ],
    },
  }),
  choice({
    id: 'ex-kd-04',
    themeId: 'klr-deckungsbeitrag',
    title: 'Engpass: relativer Deckungsbeitrag',
    difficulty: 'schwer',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Engpass sind Maschinenminuten. Produkt A: db = 12,00 €/Stück, 4 Minuten/Stück. Produkt B: db = 10,00 €/Stück, 2 Minuten/Stück. Freie Kapazität liegt nicht vor. Welches Produkt ist zuerst zu fertigen?',
    explanation:
      'Am Engpass entscheidet der relative Deckungsbeitrag je Minute. A: 12,00 € / 4 min = 3,00 €/min. B: 10,00 € / 2 min = 5,00 €/min. B hat den höheren relativen Deckungsbeitrag und wird zuerst gefertigt, obwohl der absolute Stückdeckungsbeitrag von A höher ist.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Engpass relativer DB',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'd',
      options: [
        {
          id: 'a',
          label: 'Produkt A zuerst, weil der absolute Stückdeckungsbeitrag 12,00 € höher ist als 10,00 €',
        },
        {
          id: 'b',
          label: 'Produkt A zuerst, weil 4 Minuten mehr Engpasszeit binden',
        },
        {
          id: 'c',
          label: 'Beide gleichrangig, weil 12,00 € / 10,00 € denselben Rang ergibt wie 4 / 2',
        },
        {
          id: 'd',
          label: 'Produkt B zuerst, weil 5,00 €/min über 3,00 €/min liegen',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-kd-05',
    themeId: 'klr-deckungsbeitrag',
    title: 'Make-or-Buy: kritische Menge',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Eiderwerk Montage: Eigenfertigung kv = 8,00 €/Stück, zurechenbare Fixkosten der Eigenfertigung = 12.000,00 €. Fremdbezug = 11,00 €/Stück ohne eigene Fixkosten. Bestandsveränderung = 0 Stück. Wie hoch ist die kritische Menge in Stück, bei der Eigenfertigung und Fremdbezug gleich teuer sind? Falls nötig auf volle Stück aufrunden.',
    explanation:
      'Eigenfertigung: 12.000,00 € + 8,00 € · x. Fremdbezug: 11,00 € · x. Gleichsetzen: 12.000,00 + 8x = 11x → 12.000,00 = 3x → x = 4.000 Stück. Unter 4.000 Stück ist der Fremdbezug günstiger, über 4.000 Stück die Eigenfertigung.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · Make-or-Buy kritische Menge',
    relevantAccounts: [],
    expectedNumeric: { value: 4_000, unit: 'Stück', tolerance: 0, decimals: 0 },
  }),
  numeric({
    id: 'ex-kd-06',
    themeId: 'klr-deckungsbeitrag',
    title: 'Mehrstufig: Deckungsbeitrag II',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Eiderwerk Montage, mehrstufige Deckungsbeitragsrechnung: Umsatzerlöse 320.000,00 €, variable Kosten 192.000,00 €, Erzeugnisfixkosten 40.000,00 €. DB I = Umsatzerlöse − variable Kosten. DB II = DB I − Erzeugnisfixkosten. Bereichsfixkosten und Unternehmensfixkosten sind für DB II noch nicht abzuziehen. Bestandsveränderung = 0,00 €. Wie hoch ist DB II in Euro?',
    explanation:
      'DB I = 320.000,00 € − 192.000,00 € = 128.000,00 €. DB II = 128.000,00 € − 40.000,00 € = 88.000,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. B · mehrstufige DB-Rechnung',
    relevantAccounts: [],
    expectedNumeric: { value: 88_000, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
]
