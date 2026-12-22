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
 * Originäre key-ready Aufgaben für Kapitel D–F (Investition & Finanzierung).
 * IDs ex-is-*, ex-ik-*, ex-fd-*, ex-fl-*, ex-ags-*, ex-ake-* kollidieren nicht mit Welle 1/2.
 */
export const WAVE3_CATALOG_EXERCISES: CatalogExercise[] = [
  // ——— inv-statisch ———
  choice({
    id: 'ex-is-01',
    themeId: 'inv-statisch',
    title: 'Investitionsarten zuordnen',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Nordlicht Werkstatt GmbH ersetzt eine abgenutzte CNC-Fräse durch ein baugleiches Nachfolgemodell gleicher Kapazität. Welche Investitionsart liegt vor?',
    explanation:
      'Eine Ersatzinvestition ersetzt vorhandene Anlagen, ohne die Kapazität planmäßig zu erweitern. Gründungsinvestitionen entstehen bei Betriebsbeginn, Erweiterungsinvestitionen erhöhen die Kapazität, Rationalisierungsinvestitionen senken die Stückkosten bei gleicher oder geänderter Technik.',
    sourceRef: 'FibuFlow originär · WG BW Kap. D 1 · Investitionsarten',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'b',
      options: [
        { id: 'a', label: 'Gründungsinvestition' },
        { id: 'b', label: 'Ersatzinvestition' },
        { id: 'c', label: 'Erweiterungsinvestition' },
        { id: 'd', label: 'Rationalisierungsinvestition' },
      ],
    },
  }),
  choice({
    id: 'ex-is-02',
    themeId: 'inv-statisch',
    title: 'Statische und dynamische Verfahren',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Welche Aussage zu Investitionsrechnungsverfahren trifft zu?',
    explanation:
      'Statische Verfahren (Kosten-, Gewinn-, Rentabilitäts-, Amortisationsvergleich) arbeiten mit Durchschnittswerten einer Periode und vernachlässigen den Zeitwert des Geldes. Dynamische Verfahren (Kapitalwert, Annuität, interner Zinsfuß) diskontieren Zahlungsströme mit dem Kalkulationszinssatz.',
    sourceRef: 'FibuFlow originär · WG BW Kap. D 2 · Statisch vs. dynamisch',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'c',
      options: [
        {
          id: 'a',
          label: 'Die Kostenvergleichsrechnung diskontiert alle Ein- und Auszahlungen auf t = 0.',
        },
        {
          id: 'b',
          label: 'Die Kapitalwertmethode gilt als statisches Verfahren, weil sie nur eine Periode betrachtet.',
        },
        {
          id: 'c',
          label:
            'Statische Verfahren nutzen Periodendurchschnitte ohne Zinseffekt über die Zeit; dynamische Verfahren berücksichtigen den Zeitwert des Geldes.',
        },
        {
          id: 'd',
          label: 'Amortisationsrechnung und Kapitalwertmethode sind immer identisch.',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-is-03',
    themeId: 'inv-statisch',
    title: 'Kalkulatorische Abschreibung',
    difficulty: 'leicht',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Maschine „Quelltal Q4“: Anschaffungskosten AK = 96.000,00 €, geplante Nutzungsdauer n = 6 Jahre, Restwert am Ende der Nutzung RW = 6.000,00 €. Berechne die jährliche kalkulatorische Abschreibung nach der Formel (AK − RW) / n. Ergebnis in Euro, auf 2 Nachkommastellen.',
    explanation:
      'Kalkulatorische Abschreibung = (96.000,00 − 6.000,00) / 6 = 90.000,00 / 6 = 15.000,00 € je Jahr.',
    sourceRef: 'FibuFlow originär · WG BW Kap. D 2 · Kostenvergleich AfA',
    relevantAccounts: [],
    expectedNumeric: { value: 15_000, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-is-04',
    themeId: 'inv-statisch',
    title: 'Kalkulatorische Zinsen',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Dieselbe Maschine Quelltal Q4: AK = 96.000,00 €, RW = 6.000,00 €, Kalkulationszinssatz i = 10 % p. a. Berechne die jährlichen kalkulatorischen Zinsen nach der Durchschnittsmethode ((AK + RW) / 2) · i. Ergebnis in Euro, auf 2 Nachkommastellen.',
    explanation:
      'Durchschnittlich gebundenes Kapital = (96.000,00 + 6.000,00) / 2 = 51.000,00 €. Kalkulatorische Zinsen = 51.000,00 · 0,10 = 5.100,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. D 2 · Kostenvergleich Zinsen',
    relevantAccounts: [],
    expectedNumeric: { value: 5_100, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-is-05',
    themeId: 'inv-statisch',
    title: 'Kritische Auslastung zweier Anlagen',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Zwei Fertigungsanlagen der Hafenblick Manufaktur (Restwert jeweils = 0 €, nur Kostenvergleich): Anlage A fixe Kosten 32.000,00 €/Jahr und variable Kosten 8,00 €/Stück. Anlage B fixe Kosten 48.000,00 €/Jahr und variable Kosten 5,00 €/Stück. Bei welcher kritischen Menge x (Stück je Jahr) sind die Gesamtkosten gleich? Runde kaufmännisch auf ganze Stück.',
    explanation:
      '32.000 + 8x = 48.000 + 5x → 3x = 16.000 → x = 5.333,333… → gerundet 5.333 Stück. Unterhalb dieser Menge ist A günstiger, oberhalb B.',
    sourceRef: 'FibuFlow originär · WG BW Kap. D 2 · kritische Menge',
    relevantAccounts: [],
    expectedNumeric: { value: 5_333, unit: 'Stück', tolerance: 0, decimals: 0 },
  }),
  numeric({
    id: 'ex-is-06',
    themeId: 'inv-statisch',
    title: 'Amortisationsdauer (Durchschnittsmethode)',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Investition „Seeblick Sortierer“: Anschaffungsauszahlung AK = 75.000,00 €, durchschnittlicher Jahresgewinn = 9.500,00 €, kalkulatorische AfA = 15.000,00 € je Jahr (Restwert = 0 €). Berechne die Amortisationsdauer nach der Durchschnittsmethode AK / (Gewinn + kalk. AfA). Ergebnis in Jahren, auf 1 Nachkommastelle.',
    explanation:
      'Durchschnittlicher Jahresrückfluss = 9.500,00 + 15.000,00 = 24.500,00 €. Amortisationsdauer = 75.000,00 / 24.500,00 = 3,061… ≈ 3,1 Jahre.',
    sourceRef: 'FibuFlow originär · WG BW Kap. D 3 · Amortisation Durchschnitt',
    relevantAccounts: [],
    expectedNumeric: { value: 3.1, unit: 'Jahre', tolerance: 0.05, decimals: 1 },
  }),

  // ——— inv-kapitalwert ———
  choice({
    id: 'ex-ik-01',
    themeId: 'inv-kapitalwert',
    title: 'Kapitalwert-Entscheidungsregel',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Wann gilt eine Investition nach der Kapitalwertmethode als vorteilhaft (bei gegebenem Kalkulationszinssatz)?',
    explanation:
      'Bei C₀ ≥ 0 deckt die Investition die Anschaffungsauszahlung und verdient mindestens den Kalkulationszinssatz. Bei C₀ < 0 liegt die Rendite unter dem geforderten Zinssatz.',
    sourceRef: 'FibuFlow originär · WG BW Kap. D 4 · Vorteilhaftigkeit',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'a',
      options: [
        { id: 'a', label: 'Wenn der Kapitalwert C₀ ≥ 0 ist.' },
        { id: 'b', label: 'Nur wenn der Kapitalwert genau 0 ist.' },
        { id: 'c', label: 'Wenn der Kapitalwert negativ ist.' },
        { id: 'd', label: 'Nur wenn keine Liquidationserlöse anfallen.' },
      ],
    },
  }),
  numeric({
    id: 'ex-ik-02',
    themeId: 'inv-kapitalwert',
    title: 'Kapitalwert einer zweiperiodigen Investition',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Projekt „Alpenholz Presse“: Anschaffungsauszahlung I₀ = 10.000,00 € zum Zeitpunkt t = 0. Einzahlungsüberschüsse: t = 1: 6.000,00 €, t = 2: 6.000,00 €. Kalkulationszinssatz i = 10 % p. a. Liquidationserlös L₂ = 0,00 €. Berechne den Kapitalwert C₀ = −I₀ + Σ (Eₜ − Aₜ) / (1 + i)^t + Lₙ / (1 + i)^n. Runde auf 2 Nachkommastellen.',
    explanation:
      'C₀ = −10.000,00 + 6.000,00 / 1,10 + 6.000,00 / 1,21 = −10.000,00 + 5.454,545… + 4.958,677… = 413,22 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. D 4 · Kapitalwert 2 Perioden',
    relevantAccounts: [],
    expectedNumeric: { value: 413.22, unit: '€', tolerance: 0.02, decimals: 2 },
  }),
  numeric({
    id: 'ex-ik-03',
    themeId: 'inv-kapitalwert',
    title: 'Kapitalwert mit drei Perioden',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Projekt „Kupferwerk Förderband“: I₀ = 40.000,00 € (t = 0). Einzahlungsüberschüsse: t = 1: 18.000,00 €, t = 2: 16.000,00 €, t = 3: 15.000,00 €. i = 8 % p. a., Liquidationserlös L₃ = 0,00 €. Berechne C₀ und runde auf 2 Nachkommastellen.',
    explanation:
      'C₀ = −40.000,00 + 18.000 / 1,08 + 16.000 / 1,08² + 15.000 / 1,08³ = −40.000,00 + 16.666,67 + 13.717,42 + 11.907,48 = 2.291,57 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. D 4 · Kapitalwert 3 Perioden',
    relevantAccounts: [],
    expectedNumeric: { value: 2_291.57, unit: '€', tolerance: 0.05, decimals: 2 },
  }),
  choice({
    id: 'ex-ik-04',
    themeId: 'inv-kapitalwert',
    title: 'Wirkung des Kalkulationszinssatzes',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Zwei ansonsten gleiche Investitionsprojekte unterscheiden sich nur im Kalkulationszinssatz. Welche Aussage ist richtig?',
    explanation:
      'Ein höherer Kalkulationszinssatz diskontiert künftige Überschüsse stärker und senkt (ceteris paribus) den Kapitalwert. Der Zinssatz spiegelt die geforderte Mindestverzinsung bzw. Opportunitätskosten wider.',
    sourceRef: 'FibuFlow originär · WG BW Kap. D 4 · Kalkulationszinssatz',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'd',
      options: [
        {
          id: 'a',
          label: 'Ein höherer Kalkulationszinssatz erhöht immer den Kapitalwert.',
        },
        {
          id: 'b',
          label: 'Der Kalkulationszinssatz beeinflusst den Kapitalwert nicht.',
        },
        {
          id: 'c',
          label: 'Nur der Zinssatz im letzten Jahr geht in C₀ ein.',
        },
        {
          id: 'd',
          label:
            'Ein höherer Kalkulationszinssatz mindert den Barwert künftiger Überschüsse und senkt damit typischerweise C₀.',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-ik-05',
    themeId: 'inv-kapitalwert',
    title: 'Vergleich zweier Alternativen',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Alternative A: I₀ = 20.000,00 €, CF₁ = 12.000,00 €, CF₂ = 11.000,00 €, L₂ = 0 €. Alternative B: I₀ = 20.000,00 €, CF₁ = 8.000,00 €, CF₂ = 16.000,00 €, L₂ = 0 €. Kalkulationszinssatz i = 8 % p. a. Berechne den Kapitalwert von Alternative A in Euro (2 Nachkommastellen). Hinweis: Perioden t = 0…2.',
    explanation:
      'C₀(A) = −20.000 + 12.000 / 1,08 + 11.000 / 1,08² = −20.000 + 11.111,11 + 9.430,73 = 541,84 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. D 4 · Alternativenvergleich A',
    relevantAccounts: [],
    expectedNumeric: { value: 541.84, unit: '€', tolerance: 0.05, decimals: 2 },
  }),
  numeric({
    id: 'ex-ik-06',
    themeId: 'inv-kapitalwert',
    title: 'Kapitalwert Alternative B',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Dieselbe Entscheidungssituation wie zuvor: Alternative B mit I₀ = 20.000,00 €, CF₁ = 8.000,00 €, CF₂ = 16.000,00 €, L₂ = 0 €, i = 8 % p. a. Berechne C₀(B) in Euro auf 2 Nachkommastellen.',
    explanation:
      'C₀(B) = −20.000 + 8.000 / 1,08 + 16.000 / 1,08² = −20.000 + 7.407,41 + 13.717,42 = 1.124,83 €. B hat den höheren Kapitalwert und ist vorzuziehen.',
    sourceRef: 'FibuFlow originär · WG BW Kap. D 4 · Alternativenvergleich B',
    relevantAccounts: [],
    expectedNumeric: { value: 1_124.83, unit: '€', tolerance: 0.05, decimals: 2 },
  }),

  // ——— fin-darlehen ———
  choice({
    id: 'ex-fd-01',
    themeId: 'fin-darlehen',
    title: 'Finanzierungsarten systematisieren',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Seeblick KG nimmt ein Bankdarlehen auf. Wie ist diese Finanzierung einzuordnen?',
    explanation:
      'Ein Bankdarlehen ist Außenfinanzierung (Mittel kommen von außen) und zugleich Fremdfinanzierung (kein Eigentümerkapital, Rückzahlungs- und Zinspflicht).',
    sourceRef: 'FibuFlow originär · WG BW Kap. E 1 · Finanzierungsarten',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'b',
      options: [
        { id: 'a', label: 'Innenfinanzierung und Eigenfinanzierung' },
        { id: 'b', label: 'Außenfinanzierung und Fremdfinanzierung' },
        { id: 'c', label: 'Innenfinanzierung und Fremdfinanzierung' },
        { id: 'd', label: 'Außenfinanzierung und Selbstfinanzierung' },
      ],
    },
  }),
  numeric({
    id: 'ex-fd-02',
    themeId: 'fin-darlehen',
    title: 'Tilgungsdarlehen: Zinsen Jahr 1',
    difficulty: 'leicht',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Tilgungsdarlehen (nachschüssige Jahreszahlungen): Nennbetrag 60.000,00 €, Laufzeit 5 Jahre, Nominalzins 6 % p. a., konstante Tilgung. Wie hoch sind die Zinsen im ersten Jahr in Euro (2 Nachkommastellen)?',
    explanation:
      'Konstante Tilgung = 60.000 / 5 = 12.000 € je Jahr. Zinsen Jahr 1 = 60.000 · 0,06 = 3.600,00 €. Die Annuität fällt in den Folgejahren, weil die Zinsen auf die sinkende Restschuld abnehmen.',
    sourceRef: 'FibuFlow originär · WG BW Kap. E 2 · Tilgungsdarlehen',
    relevantAccounts: [],
    expectedNumeric: { value: 3_600, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-fd-03',
    themeId: 'fin-darlehen',
    title: 'Tilgungsdarlehen: Annuität Jahr 2',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Gleiches Tilgungsdarlehen: 60.000,00 €, 5 Jahre, 6 % p. a., konstante Tilgung, nachschüssige Jahreszahlungen. Wie hoch ist die Annuität (Zins + Tilgung) im zweiten Jahr in Euro (2 Nachkommastellen)?',
    explanation:
      'Tilgung je Jahr = 12.000,00 €. Restschuld zu Beginn Jahr 2 = 48.000,00 €. Zinsen Jahr 2 = 48.000 · 0,06 = 2.880,00 €. Annuität = 12.000 + 2.880 = 14.880,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. E 2 · Tilgungsdarlehen Annuität',
    relevantAccounts: [],
    expectedNumeric: { value: 14_880, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-fd-04',
    themeId: 'fin-darlehen',
    title: 'Annuitätendarlehen: Annuität',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Annuitätendarlehen (nachschüssige Jahreszahlungen): Kreditbetrag K₀ = 48.000,00 €, Laufzeit n = 4 Jahre, Zinssatz i = 5 % p. a. Berechne die konstante Annuität A = K₀ · i · (1 + i)^n / ((1 + i)^n − 1). Runde auf 2 Nachkommastellen.',
    explanation:
      '(1,05)^4 = 1,21550625. A = 48.000 · 0,05 · 1,21550625 / (1,21550625 − 1) = 2.916,15 / 0,21550625 ≈ 13.536,57 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. E 2 · Annuitätendarlehen',
    relevantAccounts: [],
    expectedNumeric: { value: 13_536.57, unit: '€', tolerance: 0.05, decimals: 2 },
  }),
  numeric({
    id: 'ex-fd-05',
    themeId: 'fin-darlehen',
    title: 'Festdarlehen: Gesamtzinsen',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Festdarlehen (endfällige Tilgung, nachschüssige Jahreszinsen): Nennbetrag 80.000,00 €, Laufzeit 4 Jahre, Nominalzins 7 % p. a. Tilgung des gesamten Betrags am Laufzeitende. Wie hoch ist die gesamte Zinsbelastung über die Laufzeit in Euro (2 Nachkommastellen)?',
    explanation:
      'Jährliche Zinsen = 80.000 · 0,07 = 5.600,00 €. Über 4 Jahre: 4 · 5.600,00 = 22.400,00 €. Die Tilgung erfolgt erst am Ende und verändert die Zinsbasis nicht.',
    sourceRef: 'FibuFlow originär · WG BW Kap. E 2 · Festdarlehen',
    relevantAccounts: [],
    expectedNumeric: { value: 22_400, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  choice({
    id: 'ex-fd-06',
    themeId: 'fin-darlehen',
    title: 'Disagio-Wirkung',
    difficulty: 'schwer',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Ein Darlehen mit Nennbetrag 50.000,00 € wird mit 4 % Disagio ausgezahlt. Welche Aussage ist richtig?',
    explanation:
      'Auszahlung = 50.000 · (1 − 0,04) = 48.000,00 €. Zinsen und Tilgung beziehen sich auf den Nennbetrag. Dadurch liegt die effektive Zinsbelastung über dem Nominalzins.',
    sourceRef: 'FibuFlow originär · WG BW Kap. E 2 · Disagio',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'c',
      options: [
        {
          id: 'a',
          label: 'Ausgezahlt werden 52.000,00 €; der Effektivzins sinkt.',
        },
        {
          id: 'b',
          label: 'Ausgezahlt werden 50.000,00 €; Disagio ändert nichts an der Liquidität.',
        },
        {
          id: 'c',
          label:
            'Ausgezahlt werden 48.000,00 €; Zinsen und Tilgung beziehen sich auf 50.000,00 €, der Effektivzins steigt.',
        },
        {
          id: 'd',
          label: 'Disagio bedeutet, dass keine Zinsen gezahlt werden müssen.',
        },
      ],
    },
  }),

  // ——— fin-leasing-innen ———
  choice({
    id: 'ex-fl-01',
    themeId: 'fin-leasing-innen',
    title: 'Operate- vs. Finanzierungsleasing',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Welche Aussage unterscheidet Operate-Leasing und Finanzierungsleasing fachlich korrekt?',
    explanation:
      'Beim Operate-Leasing trägt der Leasinggeber typischerweise das Investitionsrisiko (kurze Grundmietzeit, oft kündbar, Teilamortisation). Beim Finanzierungsleasing ist die Grundmietzeit länger und deckt den Großteil der Amortisation; wirtschaftliches Eigentum kann beim Leasingnehmer liegen.',
    sourceRef: 'FibuFlow originär · WG BW Kap. E 3 · Leasingarten',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'a',
      options: [
        {
          id: 'a',
          label:
            'Operate-Leasing: eher kurze Grundmietzeit und Investitionsrisiko beim Geber; Finanzierungsleasing: längere Grundmietzeit mit weitgehender Amortisation.',
        },
        {
          id: 'b',
          label: 'Beide Formen sind rechtlich identisch und immer beim Leasingnehmer zu bilanzieren.',
        },
        {
          id: 'c',
          label: 'Finanzierungsleasing ist immer kürzer als Operate-Leasing.',
        },
        {
          id: 'd',
          label: 'Operate-Leasing führt immer zum wirtschaftlichen Eigentum des Leasingnehmers.',
        },
      ],
    },
  }),
  choice({
    id: 'ex-fl-02',
    themeId: 'fin-leasing-innen',
    title: '40-%–90-%-Regel',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Nach der steuerlichen 40-%–90-%-Regel zur Zuordnung des wirtschaftlichen Eigentums: Wann liegt das Leasingobjekt typischerweise beim Leasingnehmer?',
    explanation:
      'Liegt die Grundmietzeit zwischen mehr als 40 % und höchstens 90 % der betriebsgewöhnlichen Nutzungsdauer und fehlen Sonderregeln (z. B. Spezialleasing), bleibt das wirtschaftliche Eigentum beim Leasinggeber. Unter ≤ 40 % oder über 90 % bzw. bei Spezialleasing kann das wirtschaftliche Eigentum dem Leasingnehmer zuzurechnen sein — in der Schulpraxis: außerhalb des 40–90-%-Korridors bzw. bei Spezialleasing oft Leasingnehmer.',
    sourceRef: 'FibuFlow originär · WG BW Kap. E 3 · wirtschaftliche Eigentum',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'b',
      options: [
        {
          id: 'a',
          label:
            'Immer, sobald überhaupt eine Leasingrate gezahlt wird.',
        },
        {
          id: 'b',
          label:
            'Typischerweise, wenn die Grundmietzeit ≤ 40 % oder > 90 % der betriebsgewöhnlichen Nutzungsdauer beträgt (bzw. bei Spezialleasing) — nicht im 40–90-%-Korridor ohne Sonderfall.',
        },
        {
          id: 'c',
          label: 'Nur wenn die Grundmietzeit genau 50 % der Nutzungsdauer beträgt.',
        },
        {
          id: 'd',
          label: 'Niemals; Leasingobjekte gehören immer dem Leasinggeber.',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-fl-03',
    themeId: 'fin-leasing-innen',
    title: 'Barwertvergleich Leasing vs. Kredit',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Maschine barer Kaufpreis 24.000,00 €. Alternative: zwei nachschüssige Leasingraten zu je 13.000,00 € in t = 1 und t = 2 (keine Schlusszahlung). Kalkulationszinssatz i = 10 % p. a. Berechne den Barwert der Leasingraten in t = 0 (Euro, 2 Nachkommastellen). Hinweis: BW = 13.000 / 1,10 + 13.000 / 1,21.',
    explanation:
      'BW = 13.000 / 1,10 + 13.000 / 1,21 = 11.818,18 + 10.743,80 = 22.561,98 €. Der Barwert liegt unter dem Kaufpreis 24.000,00 €; unter diesen Annahmen ist Leasing günstiger.',
    sourceRef: 'FibuFlow originär · WG BW Kap. E 3 · Leasing-Barwert',
    relevantAccounts: [],
    expectedNumeric: { value: 22_561.98, unit: '€', tolerance: 0.05, decimals: 2 },
  }),
  choice({
    id: 'ex-fl-04',
    themeId: 'fin-leasing-innen',
    title: 'Kapitalfreisetzungseffekt',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Was beschreibt der Kapitalfreisetzungseffekt aus Abschreibungsgegenwerten?',
    explanation:
      'Abschreibungen mindern den Gewinn, ohne gleichzeitig liquide Mittel abfließen zu lassen (sofern Umsatzerlöse die Kosten decken). Die in den Erlösen enthaltenen AfA-Gegenwerte stehen bis zur Ersatzbeschaffung als Innenfinanzierungsmittel zur Verfügung.',
    sourceRef: 'FibuFlow originär · WG BW Kap. E 4 · Kapitalfreisetzung',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'c',
      options: [
        {
          id: 'a',
          label: 'Abschreibungen erhöhen immer die Bankverbindlichkeiten.',
        },
        {
          id: 'b',
          label: 'Abschreibungen sind Auszahlungen und binden zusätzliches Kapital.',
        },
        {
          id: 'c',
          label:
            'In den Umsatzerlösen enthaltene AfA-Gegenwerte stehen als liquide Mittel zur Verfügung, ohne dass die AfA selbst auszahlungswirksam ist.',
        },
        {
          id: 'd',
          label: 'Nur außerplanmäßige Abschreibungen erzeugen Liquidität.',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-fl-05',
    themeId: 'fin-leasing-innen',
    title: 'Kapazitätserweiterungseffekt (vereinfacht)',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Vereinfachter Lohmann-Ruchti-Effekt: Eine Anlage kostet 40.000,00 € und wird linear über 4 Jahre auf Restwert 0 € abgeschrieben (10.000,00 € je Jahr). Die AfA-Gegenwerte werden sofort in identische Anlagen reinvestiert. Nach Ablauf von genau 4 Jahren stehen rechnerisch wie viele Anlagen bereit (Ausgangsanlage mitgezählt), wenn jedes Jahr genau eine volle Anlage nachgekauft werden kann, sobald 40.000,00 € angesammelt sind? Hinweis: In t = 1…3 reichen die kumulierten AfA-Beträge noch nicht für einen Kauf; in t = 4 entsteht die erste Ersatz-/Zusatzanlage aus 40.000 €. Für diese Schulaufgabe gilt: Ausgangsanlage + 1 Nachkauf = ?',
    explanation:
      'Nach vier Jahren sind 4 · 10.000 = 40.000 € AfA-Gegenwerte angesammelt — genau der Preis einer weiteren Anlage. Zusammen mit der noch genutzten Ausgangsanlage stehen rechnerisch 2 Anlagen bereit. (Der volle periodische Expansionseffekt mit unterjährigen Käufen geht darüber hinaus; hier gilt die explizite Aufgabenannahme.)',
    sourceRef: 'FibuFlow originär · WG BW Kap. E 4 · Lohmann-Ruchti vereinfacht',
    relevantAccounts: [],
    expectedNumeric: { value: 2, unit: 'Anlagen', tolerance: 0, decimals: 0 },
  }),
  choice({
    id: 'ex-fl-06',
    themeId: 'fin-leasing-innen',
    title: 'Finanzierung aus Rückstellungen',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Warum können Pensionsrückstellungen einen Innenfinanzierungseffekt haben?',
    explanation:
      'Die Zuführung zur Pensionsrückstellung ist Aufwand und mindert den ausschüttungsfähigen Gewinn, ohne dass gleichzeitig die volle Liquidität abfließt. Bis zur späteren Auszahlung stehen die Gegenwerte zeitweilig im Unternehmen.',
    sourceRef: 'FibuFlow originär · WG BW Kap. E 5 · Rückstellungsfinanzierung',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'd',
      options: [
        {
          id: 'a',
          label: 'Weil Rückstellungen immer sofort bar ausgezahlt werden.',
        },
        {
          id: 'b',
          label: 'Weil Rückstellungen Eigenkapital sind und nie zurückgezahlt werden.',
        },
        {
          id: 'c',
          label: 'Weil Pensionsrückstellungen steuerfrei sind und keine Aufwandswirkung haben.',
        },
        {
          id: 'd',
          label:
            'Weil der Aufwand die Ausschüttung mindert, die Auszahlung aber erst später erfolgt — die Gegenwerte stehen zwischenzeitlich zur Verfügung.',
        },
      ],
    },
  }),

  // ——— ag-grundlagen-selbstfinanzierung ———
  choice({
    id: 'ex-ags-01',
    themeId: 'ag-grundlagen-selbstfinanzierung',
    title: 'Organe der AG',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Welches Organ der Aktiengesellschaft leitet die Gesellschaft unter eigener Verantwortung und vertritt sie nach außen?',
    explanation:
      'Der Vorstand leitet die AG und vertritt sie. Der Aufsichtsrat bestellt und überwacht den Vorstand. Die Hauptversammlung der Aktionäre entscheidet u. a. über Satzung, Entlastung und Gewinnverwendung.',
    sourceRef: 'FibuFlow originär · WG BW Kap. F 1 · Organe',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'a',
      options: [
        { id: 'a', label: 'Vorstand' },
        { id: 'b', label: 'Aufsichtsrat' },
        { id: 'c', label: 'Hauptversammlung' },
        { id: 'd', label: 'Abschlussprüfer' },
      ],
    },
  }),
  choice({
    id: 'ex-ags-02',
    themeId: 'ag-grundlagen-selbstfinanzierung',
    title: 'Aktienarten',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Welche Aussage zu Aktienarten ist richtig?',
    explanation:
      'Stammaktien gewähren die vollen Mitgliedschaftsrechte inkl. Stimmrecht. Vorzugsaktien können mit Vorzügen (z. B. Dividende) ausgestattet sein und dafür das Stimmrecht ausschließen. Stückaktien sind nennwertlos mit anteiligem Betrag am Grundkapital; Nennwertaktien tragen einen festen Nennbetrag.',
    sourceRef: 'FibuFlow originär · WG BW Kap. F 1 · Aktienarten',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'c',
      options: [
        {
          id: 'a',
          label: 'Vorzugsaktien haben immer ein doppeltes Stimmrecht gegenüber Stammaktien.',
        },
        {
          id: 'b',
          label: 'Stückaktien dürfen keinen Anteil am Grundkapital vermitteln.',
        },
        {
          id: 'c',
          label:
            'Stammaktien haben in der Regel Stimmrecht; Vorzugsaktien können stimmrechtslos mit Vermögensvorzug ausgestaltet sein.',
        },
        {
          id: 'd',
          label: 'Namensaktien sind immer stimmrechtslos.',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-ags-03',
    themeId: 'ag-grundlagen-selbstfinanzierung',
    title: 'Bilanzkurs berechnen',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Rheinbogen AG: bilanzielles Eigenkapital = 2.400.000,00 €, Grundkapital = 1.500.000,00 €. Berechne den Bilanzkurs = (bilanzielles EK / Grundkapital) · 100. Ergebnis in Prozent, auf 1 Nachkommastelle.',
    explanation:
      'Bilanzkurs = 2.400.000 / 1.500.000 · 100 = 160,0 %. Er zeigt den rechnerischen Wert des Eigenkapitals je 100 € Grundkapital.',
    sourceRef: 'FibuFlow originär · WG BW Kap. F 2 · Bilanzkurs',
    relevantAccounts: [],
    expectedNumeric: { value: 160, unit: '%', tolerance: 0.05, decimals: 1 },
  }),
  numeric({
    id: 'ex-ags-04',
    themeId: 'ag-grundlagen-selbstfinanzierung',
    title: 'Eigenkapital je Aktie',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Rheinbogen AG: bilanzielles Eigenkapital 2.400.000,00 €, Anzahl ausgegebener Stückaktien = 150.000. Wie hoch ist das Eigenkapital je Aktie in Euro (2 Nachkommastellen)?',
    explanation:
      'EK je Aktie = 2.400.000 / 150.000 = 16,00 €. Das entspricht dem Bilanzkurs 160 % bei einem rechnerischen Nennbetrag von 10,00 € je Stückaktie (1.500.000 / 150.000).',
    sourceRef: 'FibuFlow originär · WG BW Kap. F 2 · EK je Aktie',
    relevantAccounts: [],
    expectedNumeric: { value: 16, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  choice({
    id: 'ex-ags-05',
    themeId: 'ag-grundlagen-selbstfinanzierung',
    title: 'Offene Selbstfinanzierung',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Hauptversammlung beschließt, einen Teil des Jahresüberschusses in die Gewinnrücklagen einzustellen (Thesaurierung). Welche Wirkung trifft zu?',
    explanation:
      'Offene Selbstfinanzierung erhöht über die Rücklagenbildung das bilanzielle Eigenkapital. Eigenkapitalquote und Bilanzkurs steigen (ceteris paribus), ohne dass neue Gesellschafter aufgenommen werden.',
    sourceRef: 'FibuFlow originär · WG BW Kap. F 2 · offene Selbstfinanzierung',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'b',
      options: [
        {
          id: 'a',
          label: 'Das Eigenkapital sinkt, weil Gewinn nicht ausgeschüttet wird.',
        },
        {
          id: 'b',
          label:
            'Das bilanzielle Eigenkapital steigt; Eigenkapitalquote und Bilanzkurs nehmen typischerweise zu.',
        },
        {
          id: 'c',
          label: 'Es entsteht zwingend neues Fremdkapital in gleicher Höhe.',
        },
        {
          id: 'd',
          label: 'Die Thesaurierung ist ausschließlich stille Selbstfinanzierung.',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-ags-06',
    themeId: 'ag-grundlagen-selbstfinanzierung',
    title: 'Bilanzkurs nach Thesaurierung',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Ausgangslage: Grundkapital 1.500.000,00 €, bilanzielles EK 2.400.000,00 €. Nun werden zusätzlich 150.000,00 € aus dem Jahresüberschuss in die Gewinnrücklagen eingestellt. Neues bilanzielles EK = 2.550.000,00 €. Berechne den neuen Bilanzkurs in Prozent (1 Nachkommastelle).',
    explanation:
      'Neuer Bilanzkurs = 2.550.000 / 1.500.000 · 100 = 170,0 %. Durch offene Selbstfinanzierung steigt der Bilanzkurs von 160 % auf 170 %.',
    sourceRef: 'FibuFlow originär · WG BW Kap. F 2 · Bilanzkurs nach Thesaurierung',
    relevantAccounts: [],
    expectedNumeric: { value: 170, unit: '%', tolerance: 0.05, decimals: 1 },
  }),

  // ——— ag-kapitalerhoehung ———
  choice({
    id: 'ex-ake-01',
    themeId: 'ag-kapitalerhoehung',
    title: 'Ordentliche Kapitalerhöhung',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Was kennzeichnet eine ordentliche Kapitalerhöhung gegen Einlagen?',
    explanation:
      'Bei der ordentlichen Kapitalerhöhung beschließt die Hauptversammlung die Ausgabe neuer Aktien gegen Einlagen. Altaktionäre erhalten ein Bezugsrecht, damit ihre Beteiligung und ihr Vermögensanteil nicht verwässert werden.',
    sourceRef: 'FibuFlow originär · WG BW Kap. F 3 · Kapitalerhöhung',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'a',
      options: [
        {
          id: 'a',
          label:
            'Ausgabe neuer Aktien gegen Einlagen mit gesetzlichem Bezugsrecht der Altaktionäre (sofern nicht ausgeschlossen).',
        },
        {
          id: 'b',
          label: 'Umwandlung von Rücklagen in Grundkapital ohne Einlagen.',
        },
        {
          id: 'c',
          label: 'Ausschließlich bedingte Kapitalerhöhung für Wandelschuldverschreibungen.',
        },
        {
          id: 'd',
          label: 'Herabsetzung des Grundkapitals zur Verlustausgleichung.',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-ake-02',
    themeId: 'ag-kapitalerhoehung',
    title: 'Bezugsrecht berechnen',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Kapitalerhöhung ohne Dividendenabschlag: alte Aktien a = 3, neue Aktien n = 1 (Bezugsverhältnis 3 : 1). Alter Börsenkurs Kₐ = 180,00 €, Ausgabekurs der jungen Aktien Kₙ = 140,00 €. Berechne den rechnerischen Wert des Bezugsrechts BR = (Kₐ − Kₙ) / (a/n + 1). Ergebnis in Euro, 2 Nachkommastellen.',
    explanation:
      'BR = (180 − 140) / (3/1 + 1) = 40 / 4 = 10,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. F 3 · Bezugsrecht',
    relevantAccounts: [],
    expectedNumeric: { value: 10, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-ake-03',
    themeId: 'ag-kapitalerhoehung',
    title: 'Neuer Mischkurs',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Gleiche Daten: Kₐ = 180,00 €, BR = 10,00 €. Berechne den neuen Mischkurs Kₘ = Kₐ − BR (ohne Dividendenabschlag). Ergebnis in Euro, 2 Nachkommastellen.',
    explanation:
      'Kₘ = 180,00 − 10,00 = 170,00 €. Kontrolle: Kₘ = (3 · 180 + 1 · 140) / 4 = 680 / 4 = 170,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. F 3 · Mischkurs',
    relevantAccounts: [],
    expectedNumeric: { value: 170, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-ake-04',
    themeId: 'ag-kapitalerhoehung',
    title: 'Emissionsagio in die Kapitalrücklage',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Talblick AG erhöht das Grundkapital um 200.000,00 € (Nennbetrag der jungen Aktien). Ausgabekurs je 100 € Nennbetrag = 140 €, also Agio 40 %. Wie hoch ist das gesamte Emissionsagio, das in die Kapitalrücklage einzustellen ist, in Euro (2 Nachkommastellen)?',
    explanation:
      'Agio = 200.000 · 0,40 = 80.000,00 €. Das Agio wird gemäß § 272 Abs. 2 Nr. 1 HGB in die Kapitalrücklage eingestellt.',
    sourceRef: 'FibuFlow originär · WG BW Kap. F 3 · Emissionsagio',
    relevantAccounts: [],
    expectedNumeric: { value: 80_000, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  choice({
    id: 'ex-ake-05',
    themeId: 'ag-kapitalerhoehung',
    title: 'Vermögensausgleich Altaktionär',
    difficulty: 'schwer',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Ein Altaktionär besitzt genau die für das Bezugsverhältnis benötigte Anzahl alter Aktien. Welche Aussage zum Vermögensausgleich ist richtig?',
    explanation:
      'Übt er das Bezugsrecht aus, zahlt er den Ausgabekurs und behält seinen relativen Anteil. Verkauft er die Bezugsrechte, erhält er den Bezugsrechtserlös als Ausgleich für die Kursverwässerung. Beides führt (rechnerisch, ohne Transaktionskosten) zum Vermögensausgleich.',
    sourceRef: 'FibuFlow originär · WG BW Kap. F 3 · Vermögensausgleich',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'd',
      options: [
        {
          id: 'a',
          label: 'Nur die Ausübung des Bezugsrechts kann den Vermögensverlust ausgleichen.',
        },
        {
          id: 'b',
          label: 'Nur der Verkauf der Bezugsrechte gleicht den Vermögensverlust aus.',
        },
        {
          id: 'c',
          label: 'Weder Ausübung noch Verkauf können den Kursverlust ausgleichen.',
        },
        {
          id: 'd',
          label:
            'Sowohl Ausübung als auch Verkauf der Bezugsrechte führen rechnerisch zum Vermögensausgleich.',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-ake-06',
    themeId: 'ag-kapitalerhoehung',
    title: 'Opération Blanche: benötigte Bezugsrechte',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Opération Blanche (ohne zusätzlichen Mitteleinsatz): Bezugsverhältnis 4 : 1, Kₐ = 120,00 €, Kₙ = 100,00 €, BR = (120 − 100) / (4 + 1) = 4,00 €. Ein Aktionär besitzt 116 alte Aktien (und damit 116 Bezugsrechte). Wie viele Bezugsrechte muss er verkaufen, damit er aus dem Erlös genau so viele junge Aktien zum Ausgabekurs beziehen kann, wie mit den verbleibenden Bezugsrechten möglich sind? Ergebnis als ganze Zahl. Hinweis: verkaufte Rechte · BR = bezogene junge Aktien · Kₙ und bezogene junge Aktien = (116 − verkaufte Rechte) / 4.',
    explanation:
      'Sei v die Zahl verkaufter Rechte. Dann: v · 4 = ((116 − v) / 4) · 100 → 4v = 25 · (116 − v) → 4v = 2.900 − 25v → 29v = 2.900 → v = 100. Kontrolle: 16 verbleibende Rechte → 4 junge Aktien zu je 100,00 € = 400,00 €; Verkaufserlös 100 · 4,00 = 400,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. F 3 · Opération Blanche',
    relevantAccounts: [],
    expectedNumeric: { value: 100, unit: 'Bezugsrechte', tolerance: 0, decimals: 0 },
  }),
]
