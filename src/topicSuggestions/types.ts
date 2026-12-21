export const TOPIC_SUGGESTION_CATEGORIES = [
  'buchungssaetze',
  'abschluss',
  'kennzahlen',
  'lernzettel',
  'sonstiges',
] as const

export type TopicSuggestionCategory = (typeof TOPIC_SUGGESTION_CATEGORIES)[number]

export const TOPIC_SUGGESTION_LEVELS = [
  'einstieg',
  'mittel',
  'fortgeschritten',
] as const

export type TopicSuggestionLevel = (typeof TOPIC_SUGGESTION_LEVELS)[number]

export const TOPIC_SUGGESTION_STATUSES = [
  'new',
  'triaged',
  'duplicate',
  'planned',
  'shipped',
  'declined',
] as const

export type TopicSuggestionStatus = (typeof TOPIC_SUGGESTION_STATUSES)[number]

export const TOPIC_TITLE_MIN = 4
export const TOPIC_TITLE_MAX = 120
export const TOPIC_DESCRIPTION_MIN = 10
export const TOPIC_DESCRIPTION_MAX = 1500
export const TOPIC_DAILY_LIMIT = 5
export const TOPIC_COOLDOWN_MS = 60_000
export const LOCAL_TOPIC_USER_ID = 'local-demo-user'

export interface TopicSuggestionInput {
  category: string
  title: string
  description: string
  targetLevel?: string | null
}

export interface TopicSuggestion {
  id: string
  userId: string
  category: TopicSuggestionCategory
  title: string
  description: string
  targetLevel: TopicSuggestionLevel | null
  status: TopicSuggestionStatus
  triageNotes: string | null
  duplicateOf: string | null
  createdAt: string
  updatedAt: string
}

export type TopicSuggestionErrorCode =
  | 'validation'
  | 'invalid_category'
  | 'invalid_title'
  | 'invalid_description'
  | 'invalid_target_level'
  | 'invalid_status'
  | 'not_authenticated'
  | 'topic_suggestion_cooldown'
  | 'topic_suggestion_daily_limit'
  | 'forbidden'
  | 'not_found'
  | 'unavailable'

export interface TopicDuplicateHint {
  kind: 'theme' | 'lernzettel' | 'abschluss' | 'kennzahlen'
  title: string
  href: string
  kindLabel: string
}

export type SubmitTopicSuggestionResult =
  | { ok: true; suggestion: TopicSuggestion }
  | { ok: false; code: TopicSuggestionErrorCode; message: string }

export type ListTopicSuggestionsResult =
  | { ok: true; suggestions: TopicSuggestion[] }
  | { ok: false; code: TopicSuggestionErrorCode; message: string }

export type UpdateTopicSuggestionResult =
  | { ok: true; suggestion: TopicSuggestion }
  | { ok: false; code: TopicSuggestionErrorCode; message: string }
