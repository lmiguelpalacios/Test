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
]

export const EXERCISE_THEME_COUNT = EXERCISE_THEMES.length
