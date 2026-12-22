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
 * Originäre key-ready Aufgaben für Kapitel A (Beschaffung) und C (Absatzmarketing).
 * IDs ex-bs-*, ex-bl-*, ex-mm-*, ex-mp-*, ex-md-* kollidieren nicht mit Wellen 1–3.
 */
export const WAVE4_CATALOG_EXERCISES: CatalogExercise[] = [
  // ——— beschaffung-strategien ———
  choice({
    id: 'ex-bs-01',
    themeId: 'beschaffung-strategien',
    title: 'Beschaffungsstrategien zuordnen',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Quelltal Bike GmbH lässt Sitzpolster erst anliefern, wenn die Montage den jeweiligen Rahmen im Takt braucht — ohne eigenes Sicherheitslager beim Abnehmer. Welche Beschaffungsstrategie liegt vor?',
    explanation:
      'Fertigungssynchrone Beschaffung (Just-in-Time bzw. Just-in-Sequence) liefert materialgenau zum Produktionsbedarf und verzichtet weitgehend auf Abnehmerlager. Einzelbeschaffung deckt einen konkreten Bedarf einmalig; Vorratsbeschaffung baut Lagerbestände auf.',
    sourceRef: 'FibuFlow originär · WG BW Kap. A 1 · Beschaffungsstrategien',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'c',
      options: [
        { id: 'a', label: 'Einzelbeschaffung im Bedarfsfall' },
        { id: 'b', label: 'Vorratsbeschaffung' },
        { id: 'c', label: 'Fertigungssynchrone Beschaffung (Just-in-Time / Just-in-Sequence)' },
        { id: 'd', label: 'Multiple Sourcing ohne Lagerbindung' },
      ],
    },
  }),
  choice({
    id: 'ex-bs-02',
    themeId: 'beschaffung-strategien',
    title: 'Single vs. Multiple Sourcing',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Welche Aussage zu Single Sourcing und Multiple Sourcing trifft zu?',
    explanation:
      'Single Sourcing bündelt den Bedarf bei einem Lieferanten (Mengenrabatte, enge Kooperation, aber Abhängigkeitsrisiko). Multiple Sourcing verteilt denselben Bedarf auf mehrere Lieferanten und erhöht die Versorgungssicherheit bei oft höheren Preisen und Abwicklungskosten.',
    sourceRef: 'FibuFlow originär · WG BW Kap. A 1 · Sourcing',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'b',
      options: [
        {
          id: 'a',
          label: 'Multiple Sourcing bedeutet immer den Bezug aus dem Ausland.',
        },
        {
          id: 'b',
          label:
            'Single Sourcing erhöht typischerweise die Abhängigkeit von einem Lieferanten, Multiple Sourcing die Versorgungssicherheit.',
        },
        {
          id: 'c',
          label: 'Single Sourcing schließt Mengenrabatte grundsätzlich aus.',
        },
        {
          id: 'd',
          label: 'Local Sourcing und Single Sourcing sind synonyme Begriffe.',
        },
      ],
    },
  }),
  choice({
    id: 'ex-bs-03',
    themeId: 'beschaffung-strategien',
    title: 'Global vs. Local Sourcing',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Nordlicht Sensorik AG bezieht Spezialchips bewusst nur von zwei Werken im Umkreis von 80 km, um kurze Lieferwege und schnelle Abstimmung zu sichern. Welches Sourcing-Konzept steht im Vordergrund?',
    explanation:
      'Local Sourcing beschafft aus räumlicher Nähe (kurze Wege, flexible Abstimmung). Global Sourcing sucht weltweit nach dem günstigsten bzw. besten Angebot und nimmt längere Lieferketten in Kauf.',
    sourceRef: 'FibuFlow originär · WG BW Kap. A 1 · Global/Local',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'a',
      options: [
        { id: 'a', label: 'Local Sourcing' },
        { id: 'b', label: 'Global Sourcing' },
        { id: 'c', label: 'Exclusive Sourcing' },
        { id: 'd', label: 'Spot Sourcing' },
      ],
    },
  }),
  numeric({
    id: 'ex-bs-04',
    themeId: 'beschaffung-strategien',
    title: 'Bezugskalkulation: Einstandspreis',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Angebot der Hafenblick Teile KG an die Quelltal Bike GmbH: Listeneinkaufspreis 12.000,00 €, Liefererrabatt 10 %, Liefererskonto 2 %, Bezugskosten (Fracht, Verpackung) 240,00 €. Schema: Listeneinkaufspreis − Liefererrabatt = Zieleinkaufspreis − Liefererskonto = Bareinkaufspreis + Bezugskosten = Einstandspreis (Bezugspreis). Ohne Umsatzsteuer rechnen. Wie hoch ist der Einstandspreis in Euro, auf 2 Nachkommastellen?',
    explanation:
      'Zieleinkaufspreis = 12.000,00 − 10 % = 10.800,00 €. Bareinkaufspreis = 10.800,00 − 2 % = 10.584,00 €. Einstandspreis = 10.584,00 + 240,00 = 10.824,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. A 1 · Bezugskalkulation',
    relevantAccounts: [],
    expectedNumeric: { value: 10_824, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-bs-05',
    themeId: 'beschaffung-strategien',
    title: 'Bezugskalkulation: Bareinkaufspreis',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Dieselbe Bezugskette für eine andere Position: Listeneinkaufspreis 8.500,00 €, Liefererrabatt 5 %, Liefererskonto 3 %. Berechne nur den Bareinkaufspreis (noch ohne Bezugskosten) nach Listeneinkaufspreis − Rabatt = Zieleinkaufspreis − Skonto = Bareinkaufspreis. Ergebnis in Euro, auf 2 Nachkommastellen.',
    explanation:
      'Zieleinkaufspreis = 8.500,00 − 5 % = 8.075,00 €. Bareinkaufspreis = 8.075,00 − 3 % = 7.832,75 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. A 1 · Bareinkaufspreis',
    relevantAccounts: [],
    expectedNumeric: { value: 7_832.75, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-bs-06',
    themeId: 'beschaffung-strategien',
    title: 'Nutzwertanalyse zweier Lieferanten',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Seeblick Werkstatt vergleicht zwei Lieferanten mit gewichteter Nutzwertanalyse. Gewichte: Preis 50 %, Qualität 30 %, Lieferzeit 20 %. Punkte (0–100): Lieferant Alpenholz — Preis 70, Qualität 80, Lieferzeit 60. Lieferant Talwerk — Preis 90, Qualität 60, Lieferzeit 80. Nutzwert = Σ (Punkte × Gewicht). Wie hoch ist der Nutzwert von Lieferant Talwerk? Ergebnis als Zahl auf 1 Nachkommastelle (z. B. 78,0).',
    explanation:
      'Talwerk: 90 · 0,50 + 60 · 0,30 + 80 · 0,20 = 45 + 18 + 16 = 79,0. (Alpenholz zum Vergleich: 70 · 0,50 + 80 · 0,30 + 60 · 0,20 = 35 + 24 + 12 = 71,0 — Talwerk liegt vorn.)',
    sourceRef: 'FibuFlow originär · WG BW Kap. A 1 · Nutzwertanalyse',
    relevantAccounts: [],
    expectedNumeric: { value: 79, unit: 'Punkte', tolerance: 0.05, decimals: 1 },
  }),

  // ——— beschaffung-instrumente-lager ———
  choice({
    id: 'ex-bl-01',
    themeId: 'beschaffung-instrumente-lager',
    title: 'ABC-Analyse: A-Güter',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Bei der ABC-Analyse nach Verbrauchswert: Welche Beschreibung passt typischerweise zu A-Gütern?',
    explanation:
      'A-Güter haben einen hohen Anteil am Verbrauchswert bei vergleichsweise kleinem Mengenanteil. Sie verdienen enge Disposition und oft Single-Sourcing- bzw. Just-in-Time-Überlegungen. C-Güter sind wertmäßig unbedeutend bei oft großem Mengenanteil.',
    sourceRef: 'FibuFlow originär · WG BW Kap. A 2 · ABC-Analyse',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'a',
      options: [
        {
          id: 'a',
          label: 'Hoher Anteil am Verbrauchswert, geringer Mengenanteil — besonders eng steuern.',
        },
        {
          id: 'b',
          label: 'Geringer Verbrauchswert, aber immer der größte Mengenanteil.',
        },
        {
          id: 'c',
          label: 'Nur Güter mit unregelmäßigem Verbrauch (Y-Güter).',
        },
        {
          id: 'd',
          label: 'Güter ohne Sicherheitsbestand und ohne Meldebestand.',
        },
      ],
    },
  }),
  choice({
    id: 'ex-bl-02',
    themeId: 'beschaffung-instrumente-lager',
    title: 'XYZ-Analyse und Kombination',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Welche Aussage zur XYZ-Analyse bzw. zur ABC/XYZ-Kombination ist richtig?',
    explanation:
      'X-Güter haben einen regelmäßigen, gut prognostizierbaren Verbrauch; Z-Güter schwanken stark. AX-Güter (hoher Wert + regelmäßiger Verbrauch) eignen sich besonders für eng gesteuerte, oft fertigungssynchrone Disposition.',
    sourceRef: 'FibuFlow originär · WG BW Kap. A 2 · XYZ',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'c',
      options: [
        {
          id: 'a',
          label: 'Z-Güter haben einen vollkommen konstanten Verbrauch.',
        },
        {
          id: 'b',
          label: 'Die XYZ-Analyse ersetzt die ABC-Analyse vollständig und misst nur den Verbrauchswert.',
        },
        {
          id: 'c',
          label:
            'X-Güter sind gut prognostizierbar; AX-Artikel (hoher Wert, regelmäßiger Verbrauch) eignen sich besonders für enge Disposition.',
        },
        {
          id: 'd',
          label: 'Y-Güter sind wertmäßig immer A-Güter.',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-bl-03',
    themeId: 'beschaffung-instrumente-lager',
    title: 'Meldebestand (Bestellpunkt)',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Bestellpunktverfahren der Bergquell Schrauben GmbH: durchschnittlicher Tagesverbrauch = 45 Stück/Tag, Wiederbeschaffungszeit = 6 Tage, Sicherheitsbestand = 90 Stück. Meldebestand = Tagesverbrauch × Wiederbeschaffungszeit + Sicherheitsbestand. Ergebnis in ganzen Stück.',
    explanation:
      'Meldebestand = 45 · 6 + 90 = 270 + 90 = 360 Stück. Unterschreitet der Bestand 360 Stück, wird nachbestellt.',
    sourceRef: 'FibuFlow originär · WG BW Kap. A 3 · Meldebestand',
    relevantAccounts: [],
    expectedNumeric: { value: 360, unit: 'Stück', tolerance: 0, decimals: 0 },
  }),
  numeric({
    id: 'ex-bl-04',
    themeId: 'beschaffung-instrumente-lager',
    title: 'Optimale Bestellmenge nach Andler',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Optimale Bestellmenge nach Andler: x_opt = √(200 · M · K_b / (p · i)). Jahresbedarf M = 10.000 Stück, bestellfixe Kosten K_b = 36,00 € je Bestellung, Einstandspreis p = 4,00 €/Stück, Lagerzinssatz i = 18 (für 18 % p. a., also als Prozentzahl in dieser Formel). Ergebnis in ganzen Stück (die Wurzel geht glatt auf).',
    explanation:
      'x_opt = √(200 · 10.000 · 36 / (4 · 18)) = √(72.000.000 / 72) = √1.000.000 = 1.000 Stück.',
    sourceRef: 'FibuFlow originär · WG BW Kap. A 3 · Andler',
    relevantAccounts: [],
    expectedNumeric: { value: 1_000, unit: 'Stück', tolerance: 0, decimals: 0 },
  }),
  numeric({
    id: 'ex-bl-05',
    themeId: 'beschaffung-instrumente-lager',
    title: 'Durchschnittlicher Lagerbestand',
    difficulty: 'leicht',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Lagerkennzahl der Talblick Möbel OHG: Anfangsbestand AB = 14.200,00 €, Endbestand EB = 9.800,00 €. Durchschnittlicher Lagerbestand = (AB + EB) / 2. Kaufmännisches Jahr = 360 Tage (für spätere Kennzahlen irrelevant hier). Ergebnis in Euro, auf 2 Nachkommastellen.',
    explanation:
      'Durchschnittlicher Lagerbestand = (14.200,00 + 9.800,00) / 2 = 24.000,00 / 2 = 12.000,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. A 3 · Ø Lagerbestand',
    relevantAccounts: [],
    expectedNumeric: { value: 12_000, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-bl-06',
    themeId: 'beschaffung-instrumente-lager',
    title: 'Durchschnittliche Lagerdauer',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Dieselbe Talblick Möbel OHG: durchschnittlicher Lagerbestand = 12.000,00 €, Jahresverbrauch (zu Einstandspreisen) = 48.000,00 €. Umschlagshäufigkeit = Jahresverbrauch / durchschnittlicher Lagerbestand. Durchschnittliche Lagerdauer = 360 / Umschlagshäufigkeit (kaufmännisches Jahr = 360 Tage explizit). Wie viele Tage beträgt die durchschnittliche Lagerdauer? Runde kaufmännisch auf ganze Tage.',
    explanation:
      'Umschlagshäufigkeit = 48.000 / 12.000 = 4. Lagerdauer = 360 / 4 = 90 Tage.',
    sourceRef: 'FibuFlow originär · WG BW Kap. A 3 · Lagerdauer',
    relevantAccounts: [],
    expectedNumeric: { value: 90, unit: 'Tage', tolerance: 0, decimals: 0 },
  }),

  // ——— marketing-marktforschung ———
  choice({
    id: 'ex-mm-01',
    themeId: 'marketing-marktforschung',
    title: 'Käufer- vs. Verkäufermarkt',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Auf dem Markt für Outdoor-Rucksäcke der Marke Alpenlicht übersteigt das Angebot die Nachfrage deutlich; Händler räumen mit Preisaktionen. Welche Marktlage liegt vor?',
    explanation:
      'Beim Käufermarkt dominiert das Angebot die Nachfrage — die Nachfrager (Käufer) haben die stärkere Position. Beim Verkäufermarkt ist die Nachfrage größer als das Angebot.',
    sourceRef: 'FibuFlow originär · WG BW Kap. C 1 · Marktformen',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'b',
      options: [
        { id: 'a', label: 'Verkäufermarkt' },
        { id: 'b', label: 'Käufermarkt' },
        { id: 'c', label: 'Monopol ohne Wettbewerb' },
        { id: 'd', label: 'Reiner Spotmarkt ohne Marketing' },
      ],
    },
  }),
  choice({
    id: 'ex-mm-02',
    themeId: 'marketing-marktforschung',
    title: 'Marketing-Mix (4 P)',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Welche der folgenden Instrumente gehören zum klassischen Marketing-Mix (4 P)?',
    explanation:
      'Die 4 P sind Product (Produktpolitik), Price (Preispolitik), Place (Distributionspolitik) und Promotion (Kommunikationspolitik). Personalwirtschaft oder Bilanzpolitik gehören nicht dazu.',
    sourceRef: 'FibuFlow originär · WG BW Kap. C 1 · 4 P',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'd',
      options: [
        { id: 'a', label: 'Produkt, Preis, Personal, Prozess' },
        { id: 'b', label: 'Produkt, Preis, Passiva, Promotion' },
        { id: 'c', label: 'Produkt, Portfolio, Place, Promotion' },
        { id: 'd', label: 'Produkt, Preis, Place (Distribution), Promotion (Kommunikation)' },
      ],
    },
  }),
  choice({
    id: 'ex-mm-03',
    themeId: 'marketing-marktforschung',
    title: 'Primär- vs. Sekundärforschung',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Nordlicht Outdoor AG wertet amtliche Statistiken und ältere Branchenstudien aus, ohne selbst Kunden zu befragen. Welche Forschungsart liegt vor?',
    explanation:
      'Sekundärforschung nutzt bereits vorhandene Daten (interne Archive, amtliche Statistik, Studien). Primärforschung erhebt neue Daten z. B. durch Befragung, Beobachtung, Experiment oder Panel.',
    sourceRef: 'FibuFlow originär · WG BW Kap. C 2 · Marktforschung',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'a',
      options: [
        { id: 'a', label: 'Sekundärforschung' },
        { id: 'b', label: 'Primärforschung per Experiment' },
        { id: 'c', label: 'Panelbeobachtung als Primärerhebung' },
        { id: 'd', label: 'Mystery Shopping als Primärerhebung' },
      ],
    },
  }),
  numeric({
    id: 'ex-mm-04',
    themeId: 'marketing-marktforschung',
    title: 'Absoluter Marktanteil',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Marktkennzahl: Eigener Umsatz der Quelltal Bike GmbH = 4.800.000,00 €, Marktvolumen = 24.000.000,00 €. Absoluter Marktanteil = eigener Umsatz / Marktvolumen × 100. Ergebnis in Prozent, auf 2 Nachkommastellen.',
    explanation:
      'Absoluter Marktanteil = 4.800.000 / 24.000.000 × 100 = 20,00 %.',
    sourceRef: 'FibuFlow originär · WG BW Kap. C 2 · Marktanteil absolut',
    relevantAccounts: [],
    expectedNumeric: { value: 20, unit: '%', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-mm-05',
    themeId: 'marketing-marktforschung',
    title: 'Relativer Marktanteil',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Eigener absoluter Marktanteil = 20,00 %, Marktanteil des stärksten Konkurrenten = 25,00 %. Relativer Marktanteil = eigener Marktanteil / Marktanteil des stärksten Konkurrenten (ohne × 100, als Dezimalzahl). Ergebnis auf 2 Nachkommastellen.',
    explanation:
      'Relativer Marktanteil = 20 / 25 = 0,80.',
    sourceRef: 'FibuFlow originär · WG BW Kap. C 2 · Marktanteil relativ',
    relevantAccounts: [],
    expectedNumeric: { value: 0.8, unit: 'Verhältnis', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-mm-06',
    themeId: 'marketing-marktforschung',
    title: 'Ausschöpfungsgrad',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Marktpotenzial = 40.000.000,00 €, Marktvolumen = 24.000.000,00 €. Ausschöpfungsgrad = Marktvolumen / Marktpotenzial × 100. Ergebnis in Prozent, auf 2 Nachkommastellen.',
    explanation:
      'Ausschöpfungsgrad = 24.000.000 / 40.000.000 × 100 = 60,00 %.',
    sourceRef: 'FibuFlow originär · WG BW Kap. C 2 · Ausschöpfungsgrad',
    relevantAccounts: [],
    expectedNumeric: { value: 60, unit: '%', tolerance: 0.01, decimals: 2 },
  }),

  // ——— marketing-produkt-preis ———
  choice({
    id: 'ex-mp-01',
    themeId: 'marketing-produkt-preis',
    title: 'BCG-Portfolio zuordnen',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Produkt „Seeblick E-Cargo“: hoher relativer Marktanteil in einem Markt mit niedrigem Marktwachstum. Welches BCG-Feld trifft zu?',
    explanation:
      'Cash Cows (Melkkühe) haben hohen relativen Marktanteil bei niedrigem Wachstum und generieren typischerweise hohe Liquiditätsüberschüsse. Stars: hoch/hoch; Question Marks: niedrig/hoch; Poor Dogs: niedrig/niedrig.',
    sourceRef: 'FibuFlow originär · WG BW Kap. C 3 · BCG',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'c',
      options: [
        { id: 'a', label: 'Question Mark (Nachwuchsprodukt)' },
        { id: 'b', label: 'Star (Stern)' },
        { id: 'c', label: 'Cash Cow (Melkkuh)' },
        { id: 'd', label: 'Poor Dog (Auslaufprodukt)' },
      ],
    },
  }),
  choice({
    id: 'ex-mp-02',
    themeId: 'marketing-produkt-preis',
    title: 'Produktpolitische Maßnahmen',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Alpenlicht GmbH bringt dasselbe Outdoor-Zelt in drei Farbvarianten und zwei Größen auf denselben Markt. Welche produktpolitische Maßnahme steht im Vordergrund?',
    explanation:
      'Produktdifferenzierung bietet Varianten desselben Grundprodukts für unterschiedliche Präferenzen. Innovation schafft etwas Neues; Variation ändert ein bestehendes Produkt über die Zeit; Diversifikation erschließt neue Märkte/Produktfelder; Elimination nimmt Produkte aus dem Sortiment.',
    sourceRef: 'FibuFlow originär · WG BW Kap. C 3 · Produktpolitik',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'b',
      options: [
        { id: 'a', label: 'Produktinnovation' },
        { id: 'b', label: 'Produktdifferenzierung' },
        { id: 'c', label: 'Produktdiversifikation' },
        { id: 'd', label: 'Produktelimination' },
      ],
    },
  }),
  choice({
    id: 'ex-mp-03',
    themeId: 'marketing-produkt-preis',
    title: 'Skimming vs. Penetration',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Ein Hersteller startet ein neuartiges Fitness-Wearable bewusst mit einem sehr hohen Einführungspreis und senkt den Preis später stufenweise. Welche Preisstrategie liegt vor?',
    explanation:
      'Skimming (Abschöpfungsstrategie) beginnt mit hohen Preisen und senkt später. Penetration startet niedrig, um schnell Marktanteile zu gewinnen.',
    sourceRef: 'FibuFlow originär · WG BW Kap. C 4 · Preisstrategien',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'a',
      options: [
        { id: 'a', label: 'Skimming-Strategie (Abschöpfung)' },
        { id: 'b', label: 'Penetration-Strategie' },
        { id: 'c', label: 'Verlustführerstrategie ohne Einführungspreis' },
        { id: 'd', label: 'Preisdifferenzierung nach Kundensegmenten' },
      ],
    },
  }),
  choice({
    id: 'ex-mp-04',
    themeId: 'marketing-produkt-preis',
    title: 'Sortimentsbreite und -tiefe',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Ein Fachgeschäft führt fünf Warengruppen (Zelte, Schlafsäcke, Rucksäcke, Schuhe, Bekleidung), in der Warengruppe Zelte aber nur zwei Modelle. Welche Aussage trifft zu?',
    explanation:
      'Sortimentsbreite = Anzahl der Warengruppen/Produktlinien. Sortimentstiefe = Anzahl der Artikel/Varianten innerhalb einer Warengruppe. Hier: eher breit, in Zelten flach (wenig tief).',
    sourceRef: 'FibuFlow originär · WG BW Kap. C 3 · Sortiment',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'd',
      options: [
        {
          id: 'a',
          label: 'Das Sortiment ist schmal und zugleich sehr tief in allen Gruppen.',
        },
        {
          id: 'b',
          label: 'Sortimentsbreite und -tiefe sind immer identisch.',
        },
        {
          id: 'c',
          label: 'Fünf Warengruppen bedeuten zwingend ein flaches Sortiment insgesamt.',
        },
        {
          id: 'd',
          label:
            'Das Sortiment ist relativ breit (fünf Warengruppen), in der Gruppe Zelte jedoch wenig tief.',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-mp-05',
    themeId: 'marketing-produkt-preis',
    title: 'Preiselastizität (Betrag)',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Preis steigt von 20,00 € auf 22,00 €; abgesetzte Menge sinkt von 1.000 Stück auf 850 Stück. Preiselastizität der Nachfrage ε = (prozentuale Mengenänderung) / (prozentuale Preisänderung), jeweils bezogen auf den Ausgangswert. Gib den Betrag |ε| als positiven Wert an, auf 2 Nachkommastellen gerundet.',
    explanation:
      'Mengenänderung = (850 − 1.000) / 1.000 = −15 %. Preisänderung = (22 − 20) / 20 = +10 %. ε = −15 / 10 = −1,5; Betrag |ε| = 1,50.',
    sourceRef: 'FibuFlow originär · WG BW Kap. C 4 · Preiselastizität',
    relevantAccounts: [],
    expectedNumeric: { value: 1.5, unit: 'Betrag', tolerance: 0.01, decimals: 2 },
  }),
  choice({
    id: 'ex-mp-06',
    themeId: 'marketing-produkt-preis',
    title: 'Elastisch vs. unelastisch',
    difficulty: 'schwer',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Preiselastizität der Nachfrage beträgt als Betrag |ε| = 1,50. Welche Aussage ist richtig? (Konvention: |ε| > 1 elastisch, |ε| < 1 unelastisch, |ε| = 1 proportional elastisch.)',
    explanation:
      'Bei |ε| = 1,50 > 1 reagiert die Nachfragemenge überproportional auf Preisänderungen — die Nachfrage ist elastisch. Eine Preiserhöhung senkt den Umsatz typischerweise, eine Preissenkung erhöht ihn (bei sonst gleichen Bedingungen).',
    sourceRef: 'FibuFlow originär · WG BW Kap. C 4 · Elastizität deuten',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'b',
      options: [
        { id: 'a', label: 'Die Nachfrage ist unelastisch, weil |ε| > 1.' },
        { id: 'b', label: 'Die Nachfrage ist elastisch, weil |ε| > 1.' },
        { id: 'c', label: 'Die Nachfrage ist vollkommen unelastisch (|ε| = 0).' },
        { id: 'd', label: 'Elastizität und Umsatzwirkung lassen sich nicht verbinden.' },
      ],
    },
  }),

  // ——— marketing-distribution-kommunikation ———
  choice({
    id: 'ex-md-01',
    themeId: 'marketing-distribution-kommunikation',
    title: 'Direkter vs. indirekter Absatz',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Bergquell Manufaktur verkauft Werkzeuge ausschließlich über den eigenen Webshop und den eigenen Werksverkauf an Endkunden — ohne Groß- oder Einzelhandel dazwischen. Welche Distributionsform liegt vor?',
    explanation:
      'Direkter Absatz: Hersteller → Endkunde ohne handelsmäßige Zwischenstufe. Indirekter Absatz nutzt Groß-/Einzelhandel oder andere Absatzmittler.',
    sourceRef: 'FibuFlow originär · WG BW Kap. C 5 · Distribution',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'a',
      options: [
        { id: 'a', label: 'Direkter Absatz' },
        { id: 'b', label: 'Indirekter Absatz über den Einzelhandel' },
        { id: 'c', label: 'Franchising als indirekter Mehrstufenkanal' },
        { id: 'd', label: 'Kommissionsgeschäft mit Großhandel' },
      ],
    },
  }),
  numeric({
    id: 'ex-md-02',
    themeId: 'marketing-distribution-kommunikation',
    title: 'Kritischer Umsatz Reisender vs. Handelsvertreter',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Kostenvergleich: Reisender mit Fixgehalt 48.000,00 €/Jahr zuzüglich 2 % Provision vom Umsatz. Handelsvertreter ohne Fixum mit 8 % Provision vom Umsatz. Kritischer Umsatz x: 48.000 + 0,02 · x = 0,08 · x. Bei welchem Umsatz (in Euro) sind die Kosten gleich? Runde auf 2 Nachkommastellen (hier: glattes Ergebnis).',
    explanation:
      '48.000 = 0,06 · x → x = 48.000 / 0,06 = 800.000,00 €. Unterhalb dieses Umsatzes ist der Reisende teurer; oberhalb der Handelsvertreter.',
    sourceRef: 'FibuFlow originär · WG BW Kap. C 5 · Reisender/HV',
    relevantAccounts: [],
    expectedNumeric: { value: 800_000, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  choice({
    id: 'ex-md-03',
    themeId: 'marketing-distribution-kommunikation',
    title: 'AIDA-Modell',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Welche Reihenfolge beschreibt das AIDA-Modell der Werbewirkung korrekt?',
    explanation:
      'AIDA: Attention (Aufmerksamkeit) → Interest (Interesse) → Desire (Kaufwunsch) → Action (Handlung/Kauf).',
    sourceRef: 'FibuFlow originär · WG BW Kap. C 6 · AIDA',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'c',
      options: [
        { id: 'a', label: 'Action → Interest → Desire → Attention' },
        { id: 'b', label: 'Attention → Desire → Interest → Action' },
        { id: 'c', label: 'Attention → Interest → Desire → Action' },
        { id: 'd', label: 'Interest → Attention → Action → Desire' },
      ],
    },
  }),
  choice({
    id: 'ex-md-04',
    themeId: 'marketing-distribution-kommunikation',
    title: 'Kommunikationsinstrumente',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Ein Getränkehersteller zahlt einer Streaming-Serie dafür, dass die Marke sichtbar im Film vorkommt, ohne als klassischer Werbespot unterbrochen zu werden. Welches Instrument steht im Vordergrund?',
    explanation:
      'Product Placement platziert Marken/Produkte redaktionell oder filmisch. Werbung ist bezahlte, erkennbare Kommunikation; Sales Promotion sind kurzfristige Verkaufsförderungen; Sponsoring unterstützt Personen/Events gegen kommunikative Gegenleistung; PR pflegt die öffentliche Meinung.',
    sourceRef: 'FibuFlow originär · WG BW Kap. C 6 · Kommunikation',
    relevantAccounts: [],
    expectedChoice: {
      correctOptionId: 'b',
      options: [
        { id: 'a', label: 'Klassische Mediawerbung (Spot)' },
        { id: 'b', label: 'Product Placement' },
        { id: 'c', label: 'Sales Promotion am Point of Sale' },
        { id: 'd', label: 'Öffentlichkeitsarbeit (PR) ohne Gegenleistung' },
      ],
    },
  }),
  numeric({
    id: 'ex-md-05',
    themeId: 'marketing-distribution-kommunikation',
    title: 'Tausenderkontaktpreis (TKP)',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Online-Kampagne der Nordlicht Outdoor AG: Werbekosten = 3.600,00 €, Reichweite = 450.000 Kontakte. TKP = Werbekosten / Reichweite × 1.000. Ergebnis in Euro, auf 2 Nachkommastellen.',
    explanation:
      'TKP = 3.600 / 450.000 × 1.000 = 0,008 × 1.000 = 8,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. C 6 · TKP',
    relevantAccounts: [],
    expectedNumeric: { value: 8, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-md-06',
    themeId: 'marketing-distribution-kommunikation',
    title: 'Conversion Rate',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'E-Commerce-Shop „Quelltal Bike“: 12.500 Besucher, davon 375 Bestellungen. Conversion Rate = Bestellungen / Besucher × 100. Ergebnis in Prozent, auf 2 Nachkommastellen.',
    explanation:
      'Conversion Rate = 375 / 12.500 × 100 = 3,00 %.',
    sourceRef: 'FibuFlow originär · WG BW Kap. C 6 · Conversion',
    relevantAccounts: [],
    expectedNumeric: { value: 3, unit: '%', tolerance: 0.01, decimals: 2 },
  }),
]
