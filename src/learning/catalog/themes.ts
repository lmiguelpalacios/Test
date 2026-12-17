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
    description: 'Degressive Abschreibung, Wechsel und geringwertige Wirtschaftsgüter — oft ohne Schlüssel.',
    targetRange: '6-10',
    order: 6,
  },
  {
    id: 'vorratsbewertung',
    title: 'Vorratsbewertung',
    description: 'Durchschnitt, FIFO und LIFO ohne Buchungsschlüssel in den Unterlagen.',
    targetRange: '4-8',
    order: 7,
  },
  {
    id: 'wertberichtigung',
    title: 'Wertberichtigungen',
    description: 'EWB und PWB — Musterbuchungen widersprechen dem Plan.',
    targetRange: '8-12',
    order: 8,
  },
  {
    id: 'fremdwaehrung',
    title: 'Fremdwährung',
    description: 'Fremdwährungsverbindlichkeiten ohne Differenzkonto in den PDFs.',
    targetRange: '3-6',
    order: 9,
  },
  {
    id: 'abgrenzung-rueckstellung',
    title: 'Rückstellungen und Abgrenzung',
    description: 'ARAP, PRAP, sonstige Forderungen und Verbindlichkeiten, Prozessrückstellung.',
    targetRange: '10-14',
    order: 10,
  },
  {
    id: 'komplex',
    title: 'Komplexe Geschäftsfälle',
    description: 'Abschluss, GuV, Bilanz, T-Konten und zusammengesetzte Fälle.',
    targetRange: '10-16',
    order: 11,
  },
]
