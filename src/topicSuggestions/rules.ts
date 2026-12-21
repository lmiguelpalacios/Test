import {
  TOPIC_DESCRIPTION_MAX,
  TOPIC_DESCRIPTION_MIN,
  TOPIC_SUGGESTION_CATEGORIES,
  TOPIC_SUGGESTION_LEVELS,
  TOPIC_SUGGESTION_STATUSES,
  TOPIC_TITLE_MAX,
  TOPIC_TITLE_MIN,
  type TopicSuggestionCategory,
  type TopicSuggestionErrorCode,
  type TopicSuggestionInput,
  type TopicSuggestionLevel,
  type TopicSuggestionStatus,
} from './types'

export const TOPIC_CATEGORY_LABELS: Record<TopicSuggestionCategory, string> = {
  buchungssaetze: 'Buchungssätze',
  abschluss: 'Kontenabschluss, GuV & Bilanz',
  kennzahlen: 'BWL-Kennzahlen',
  lernzettel: 'Lernzettel',
  sonstiges: 'Sonstiges',
}

export const TOPIC_LEVEL_LABELS: Record<TopicSuggestionLevel, string> = {
  einstieg: 'Einstieg',
  mittel: 'Mittel',
  fortgeschritten: 'Fortgeschritten',
}

export const TOPIC_STATUS_LABELS: Record<TopicSuggestionStatus, string> = {
  new: 'Eingereicht',
  triaged: 'Geprüft',
  duplicate: 'Bereits vorhanden',
  planned: 'Geplant',
  shipped: 'Umgesetzt',
  declined: 'Abgelehnt',
}

export const TOPIC_ERROR_MESSAGES: Record<TopicSuggestionErrorCode, string> = {
  validation: 'Bitte prüfe die Eingaben.',
  invalid_category: 'Bitte einen gültigen Bereich wählen.',
  invalid_title: `Der Titel braucht ${TOPIC_TITLE_MIN} bis ${TOPIC_TITLE_MAX} Zeichen.`,
  invalid_description: `Die Beschreibung braucht ${TOPIC_DESCRIPTION_MIN} bis ${TOPIC_DESCRIPTION_MAX} Zeichen.`,
  invalid_target_level: 'Bitte einen gültigen Schwierigkeitsgrad wählen.',
  invalid_status: 'Ungültiger Status.',
  not_authenticated: 'Bitte anmelden, um ein Thema vorzuschlagen.',
  topic_suggestion_cooldown:
    'Bitte warte einen Moment: höchstens ein Vorschlag pro Minute.',
  topic_suggestion_daily_limit:
    'Du hast in den letzten 24 Stunden bereits 5 Themen vorgeschlagen.',
  forbidden: 'Nur für Plattform-Admins.',
  not_found: 'Vorschlag nicht gefunden.',
  unavailable: 'Themenvorschläge sind gerade nicht verfügbar.',
}

export function isTopicSuggestionCategory(
  value: string,
): value is TopicSuggestionCategory {
  return (TOPIC_SUGGESTION_CATEGORIES as readonly string[]).includes(value)
}

export function isTopicSuggestionLevel(
  value: string,
): value is TopicSuggestionLevel {
  return (TOPIC_SUGGESTION_LEVELS as readonly string[]).includes(value)
}

export function isTopicSuggestionStatus(
  value: string,
): value is TopicSuggestionStatus {
  return (TOPIC_SUGGESTION_STATUSES as readonly string[]).includes(value)
}

export function topicStatusLabel(status: TopicSuggestionStatus): string {
  return TOPIC_STATUS_LABELS[status]
}

export function normalizeTopicSuggestionInput(input: TopicSuggestionInput): {
  category: string
  title: string
  description: string
  targetLevel: string | null
} {
  const target = (input.targetLevel ?? '').trim().toLowerCase()
  return {
    category: input.category.trim().toLowerCase(),
    title: input.title.trim(),
    description: input.description.trim(),
    targetLevel: target.length > 0 ? target : null,
  }
}

export function validateTopicSuggestionInput(
  input: TopicSuggestionInput,
): TopicSuggestionErrorCode | null {
  const normalized = normalizeTopicSuggestionInput(input)
  if (!isTopicSuggestionCategory(normalized.category)) return 'invalid_category'
  if (
    normalized.title.length < TOPIC_TITLE_MIN ||
    normalized.title.length > TOPIC_TITLE_MAX
  ) {
    return 'invalid_title'
  }
  if (
    normalized.description.length < TOPIC_DESCRIPTION_MIN ||
    normalized.description.length > TOPIC_DESCRIPTION_MAX
  ) {
    return 'invalid_description'
  }
  if (
    normalized.targetLevel !== null &&
    !isTopicSuggestionLevel(normalized.targetLevel)
  ) {
    return 'invalid_target_level'
  }
  return null
}

export function mapTopicSuggestionRpcError(
  message: string | undefined,
): { code: TopicSuggestionErrorCode; message: string } {
  const raw = message || ''
  const codes: TopicSuggestionErrorCode[] = [
    'topic_suggestion_cooldown',
    'topic_suggestion_daily_limit',
    'invalid_category',
    'invalid_title',
    'invalid_description',
    'invalid_target_level',
    'invalid_status',
    'not_authenticated',
    'not_found',
  ]
  for (const code of codes) {
    if (raw.includes(code)) {
      return { code, message: TOPIC_ERROR_MESSAGES[code] }
    }
  }
  if (/forbidden/i.test(raw) || /platform_admin required/i.test(raw)) {
    return { code: 'forbidden', message: TOPIC_ERROR_MESSAGES.forbidden }
  }
  if (/not authenticated/i.test(raw) || /jwt/i.test(raw)) {
    return {
      code: 'not_authenticated',
      message: TOPIC_ERROR_MESSAGES.not_authenticated,
    }
  }
  return { code: 'unavailable', message: TOPIC_ERROR_MESSAGES.unavailable }
}
