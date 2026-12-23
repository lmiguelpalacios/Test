export type SearchSurface = 'lernen' | 'ueben'

export interface SearchSection {
  hash: string
  label: string
  text: string
}

export interface SearchDocument {
  id: string
  surface: SearchSurface
  title: string
  badge: string
  href: string
  keywords: string[]
  fulltext: string
  sections?: SearchSection[]
  themeId?: string
  taskId?: string
}

export interface SearchHit {
  id: string
  title: string
  badge: string
  snippet: string
  href: string
  score: number
  themeId?: string
  taskId?: string
  locked?: boolean
}

export const SEARCH_RESULT_LIMIT = 8

/** Felder, die im Übungsindex und in Snippets niemals vorkommen dürfen. */
export const UEBEN_SPOILER_KEYS = [
  'solution',
  'expectedValue',
  'expectedNumeric',
  'expectedChoice',
  'expectedLines',
  'expectedPercent',
  'correctChoiceId',
  'correctOptionId',
  'explanation',
  'journalLines',
  'interpretation',
  'steps',
] as const
