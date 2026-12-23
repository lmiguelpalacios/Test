export interface ExerciseTheme {
  id: string
  title: string
  description: string
  /** Orientierung, keine Lizenz zum Erfinden. */
  targetRange: string
  order: number
}

export const EXERCISE_THEMES: ExerciseTheme[] = [
  {
    id: 'grundlagen',
    title: 'Grundlagen',
    description: 'Doppik, Bilanzveränderung, Soll und Haben, einfache Vorfälle ohne und mit Erfolgswirkung.',
    targetRange: '12-18',
    order: 1,
  },
  {
    id: 'umsatzsteuer',
    title: 'Umsatzsteuer und Vorsteuer',
    description: 'Vorsteuer, Umsatzsteuer, Zahllast und Privatentnahmen mit Steuer.',
    targetRange: '10-14',
    order: 2,
  },
  {
    id: 'warenbewegung',
    title: 'Warenbewegung und Bezugskosten',
    description: 'Einkauf, Verkauf, Bezugskosten, Rücksendung und Skonto — Bestand und Verbrauch.',
    targetRange: '14-20',
    order: 3,
  },
  {
    id: 'bestandsveraenderung',
    title: 'Bestandsveränderungen',
    description: 'Fertige und unfertige Erzeugnisse, Mehrung und Minderung.',
    targetRange: '6-10',
    order: 4,
  },
  {
    id: 'anschaffung-afa',
    title: 'Anschaffungskosten und lineare AfA',
    description: 'Anschaffungskosten nach HGB und direkte lineare Abschreibung, auch monatsgenau.',
    targetRange: '10-14',
    order: 5,
  },
  {
    id: 'degressiv-gwg',
    title: 'Degressive AfA und GWG',
    description: 'Degressive Abschreibung, optimaler Wechsel zur linearen AfA und geringwertige Wirtschaftsgüter.',
    targetRange: '8-14',
    order: 6,
  },
  {
    id: 'vorratsbewertung',
    title: 'Vorratsbewertung',
    description: 'Gewogener Durchschnitt, FIFO/LIFO, strenges Niederstwertprinzip und Bestandsbuchungen.',
    targetRange: '8-14',
    order: 7,
  },
  {
    id: 'wertberichtigung',
    title: 'Wertberichtigungen',
    description: 'Zweifelhafte Forderungen, EWB, PWB und Forderungsausfall mit USt-Korrektur.',
    targetRange: '10-16',
    order: 8,
  },
  {
    id: 'fremdwaehrung',
    title: 'Fremdwährung',
    description: 'Fremdwährungsverbindlichkeiten, Höchstwertprinzip und Zahlung bei Kursänderung.',
    targetRange: '6-12',
    order: 9,
  },
  {
    id: 'bewertung-gob',
    title: 'GoB und Bewertungsprinzipien',
    description:
      'Vorsichts-, Realisations-, Imparitäts-, Niederstwert-, Höchstwert- und Stichtagsprinzip sowie Maßgeblichkeit.',
    targetRange: '6-12',
    order: 10,
  },
  {
    id: 'ag-gewinnverwendung',
    title: 'Gewinnverwendung der AG',
    description:
      'Gesetzliche Rücklage nach § 150 AktG, andere Gewinnrücklagen, Bilanzgewinn, Dividende und Ergebnisverwendungsbuchungen.',
    targetRange: '6-12',
    order: 11,
  },
  {
    id: 'abgrenzung-rueckstellung',
    title: 'Rückstellungen und Abgrenzung',
    description: 'ARAP, PRAP, sonstige Forderungen und Verbindlichkeiten, Prozessrückstellung.',
    targetRange: '10-14',
    order: 12,
  },
  {
    id: 'komplex',
    title: 'Komplexe Geschäftsfälle',
    description: 'Abschluss, GuV, Bilanz, T-Konten und zusammengesetzte Fälle.',
    targetRange: '10-16',
    order: 13,
  },
  {
    id: 'klr-grundlagen',
    title: 'KLR-Grundlagen (B 1)',
    description:
      'Rechnungskreis I (FiBu) vs. II (KLR) und die vier Begriffspaare Auszahlung/Ausgabe/Aufwand/Kosten sowie Einzahlung/Einnahme/Ertrag/Leistung.',
    targetRange: '5-8',
    order: 14,
  },
  {
    id: 'klr-abgrenzung',
    title: 'Abgrenzungsrechnung (B 2)',
    description:
      'Ergebnistabelle: Unternehmens-, Neutrales und Betriebsergebnis; neutrale Aufwendungen/Erträge; Anders- und Zusatzkosten.',
    targetRange: '5-8',
    order: 15,
  },
  {
    id: 'klr-kostenanalyse',
    title: 'Kostenanalyse (B 3)',
    description:
      'Fixe, variable und sprungfixe Kosten, Stückkosten, Gesamtkostenfunktion, Break-even, Beschäftigungsgrad und Preisuntergrenzen.',
    targetRange: '5-8',
    order: 16,
  },
  {
    id: 'klr-kostenarten-stellen',
    title: 'Kostenarten & Kostenstellen / BAB (B 4–5)',
    description:
      'Einzel- und Gemeinkosten, BAB-Zuschlagssätze, Herstellkosten der Erzeugung/des Umsatzes sowie Kostenüber- und -unterdeckung.',
    targetRange: '5-8',
    order: 17,
  },
  {
    id: 'klr-vollkosten',
    title: 'Vollkostenkalkulation (B 6.1)',
    description:
      'Industriekalkulation vorwärts, rückwärts und differenziert inkl. Skonto/Provision/Rabatt im Hundert sowie Vor-/Nachkalkulation.',
    targetRange: '5-8',
    order: 18,
  },
  {
    id: 'klr-deckungsbeitrag',
    title: 'Deckungsbeitragsrechnung (B 6.2)',
    description:
      'Ein- und mehrstufige DB-Rechnung, Zusatzauftrag bei freier Kapazität, Engpassreihenfolge und Make-or-Buy.',
    targetRange: '5-8',
    order: 19,
  },
  {
    id: 'inv-statisch',
    title: 'Statische Investitionsrechnung (D 1–D 3)',
    description:
      'Investitionsarten, Kostenvergleich (kalk. AfA und Zinsen), kritische Menge und Amortisationsrechnung.',
    targetRange: '5-8',
    order: 20,
  },
  {
    id: 'inv-kapitalwert',
    title: 'Kapitalwertmethode (D 4)',
    description:
      'Dynamische Investitionsrechnung: Kapitalwert, Vorteilhaftigkeit, Alternativenvergleich und Kalkulationszinssatz.',
    targetRange: '5-8',
    order: 21,
  },
  {
    id: 'fin-darlehen',
    title: 'Finanzierung & Darlehen (E 1–E 2)',
    description:
      'Systematik der Finanzierungsarten sowie Tilgungs-, Annuitäten- und Festdarlehen inkl. Disagio.',
    targetRange: '5-8',
    order: 22,
  },
  {
    id: 'fin-leasing-innen',
    title: 'Leasing & Innenfinanzierung (E 3–E 5)',
    description:
      'Operate-/Finanzierungsleasing, wirtschaftliche Eigentum, Finanzierung aus Abschreibungs- und Rückstellungsgegenwerten.',
    targetRange: '5-8',
    order: 23,
  },
  {
    id: 'ag-grundlagen-selbstfinanzierung',
    title: 'AG & offene Selbstfinanzierung (F 1–F 2)',
    description:
      'Organe und Aktienarten der AG, Thesaurierung, Bilanzkurs und Eigenkapital je Aktie.',
    targetRange: '5-8',
    order: 24,
  },
  {
    id: 'ag-kapitalerhoehung',
    title: 'Kapitalerhöhung gegen Einlagen (F 3)',
    description:
      'Ordentliche Kapitalerhöhung, Bezugsrecht, Mischkurs, Emissionsagio und Opération Blanche.',
    targetRange: '5-8',
    order: 25,
  },
  {
    id: 'beschaffung-strategien',
    title: 'Beschaffung: Strategien & Bezugskalkulation (A 1)',
    description:
      'Einzel-, Vorrats- und fertigungssynchrone Beschaffung, Sourcing-Konzepte, Bezugskalkulation und Nutzwertanalyse.',
    targetRange: '5-8',
    order: 26,
  },
  {
    id: 'beschaffung-instrumente-lager',
    title: 'ABC/XYZ, Bestellmenge & Lagerkennzahlen (A 2–A 3)',
    description:
      'ABC-/XYZ-Analyse, Meldebestand, optimale Bestellmenge nach Andler sowie Lagerkennzahlen (360-Tage-Jahr).',
    targetRange: '5-8',
    order: 27,
  },
  {
    id: 'marketing-marktforschung',
    title: 'Absatzmarketing & Marktforschung (C 1–C 2)',
    description:
      'Käufer-/Verkäufermarkt, Marketing-Mix (4 P), Primär-/Sekundärforschung und Marktkennzahlen.',
    targetRange: '5-8',
    order: 28,
  },
  {
    id: 'marketing-produkt-preis',
    title: 'Produkt- & Preispolitik (C 3–C 4)',
    description:
      'Produktlebenszyklus, BCG-Portfolio, produktpolitische Maßnahmen, Preisstrategien und Preiselastizität.',
    targetRange: '5-8',
    order: 29,
  },
  {
    id: 'marketing-distribution-kommunikation',
    title: 'Distribution & Kommunikation (C 5–C 6)',
    description:
      'Direkter/indirekter Absatz, Reisender vs. Handelsvertreter, Kommunikationspolitik, AIDA, TKP und Conversion.',
    targetRange: '5-8',
    order: 30,
  },
  {
    id: 'abitur-bwl-bw',
    title: 'Original-Abituraufgaben (BWL BW)',
    description:
      'Ausgewählte BWL-Teilaufgaben schriftlicher Abiturprüfungen am Wirtschaftsgymnasium Baden-Württemberg: KLR, Investition, Finanzierung, AG, Bewertung und Kennzahlen.',
    targetRange: '18-22',
    order: 31,
  },
]

/** Themen-IDs des Kapitels B (Kosten- und Leistungsrechnung). */
export const KLR_THEME_IDS = [
  'klr-grundlagen',
  'klr-abgrenzung',
  'klr-kostenanalyse',
  'klr-kostenarten-stellen',
  'klr-vollkosten',
  'klr-deckungsbeitrag',
] as const

export type KlrThemeId = (typeof KLR_THEME_IDS)[number]

export function isKlrThemeId(themeId: string): themeId is KlrThemeId {
  return (KLR_THEME_IDS as readonly string[]).includes(themeId)
}

/** Themen-IDs der Kapitel D–F (Investition & Finanzierung). */
export const INV_FIN_THEME_IDS = [
  'inv-statisch',
  'inv-kapitalwert',
  'fin-darlehen',
  'fin-leasing-innen',
  'ag-grundlagen-selbstfinanzierung',
  'ag-kapitalerhoehung',
] as const

export type InvFinThemeId = (typeof INV_FIN_THEME_IDS)[number]

export function isInvFinThemeId(themeId: string): themeId is InvFinThemeId {
  return (INV_FIN_THEME_IDS as readonly string[]).includes(themeId)
}

/** Themen-IDs der Kapitel A & C (Beschaffung & Absatzmarketing). */
export const BESCHAFFUNG_MARKETING_THEME_IDS = [
  'beschaffung-strategien',
  'beschaffung-instrumente-lager',
  'marketing-marktforschung',
  'marketing-produkt-preis',
  'marketing-distribution-kommunikation',
] as const

export type BeschaffungMarketingThemeId = (typeof BESCHAFFUNG_MARKETING_THEME_IDS)[number]

export function isBeschaffungMarketingThemeId(
  themeId: string,
): themeId is BeschaffungMarketingThemeId {
  return (BESCHAFFUNG_MARKETING_THEME_IDS as readonly string[]).includes(themeId)
}

/** Themen-ID der Original-Abituraufgaben BWL (Wirtschaftsgymnasium BW). */
export const ABITUR_THEME_IDS = ['abitur-bwl-bw'] as const

export type AbiturThemeId = (typeof ABITUR_THEME_IDS)[number]

export function isAbiturThemeId(themeId: string): themeId is AbiturThemeId {
  return (ABITUR_THEME_IDS as readonly string[]).includes(themeId)
}

/** Themen, die nicht unter „Buchungssätze“ erscheinen (eigene Hub-Bereiche). */
export function isNonBookingHubThemeId(themeId: string): boolean {
  return (
    isKlrThemeId(themeId) ||
    isInvFinThemeId(themeId) ||
    isBeschaffungMarketingThemeId(themeId) ||
    isAbiturThemeId(themeId)
  )
}

export const EXERCISE_THEME_COUNT = EXERCISE_THEMES.length
