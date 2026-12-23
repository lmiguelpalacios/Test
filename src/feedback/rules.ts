import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_CATEGORY_LABELS,
  FEEDBACK_EMAIL_MAX,
  FEEDBACK_MESSAGE_MAX,
  FEEDBACK_MESSAGE_MIN,
  FEEDBACK_NAME_MAX,
  FEEDBACK_PAGE_CONTEXT_MAX,
  type FeedbackCategory,
  type FeedbackInput,
} from './types'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** CR/LF and other control chars that enable email header injection. */
const HEADER_INJECTION_RE = /[\r\n\x00-\x1f\x7f]/

export function isFeedbackCategory(value: unknown): value is FeedbackCategory {
  return (
    typeof value === 'string' &&
    (FEEDBACK_CATEGORIES as readonly string[]).includes(value)
  )
}

export function feedbackCategoryLabel(category: FeedbackCategory): string {
  return FEEDBACK_CATEGORY_LABELS[category]
}

export function containsHeaderInjection(value: string): boolean {
  return HEADER_INJECTION_RE.test(value)
}

/** HTML-escape user content for email HTML bodies. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function trimOptional(value: string | undefined): string | undefined {
  const next = (value ?? '').trim()
  return next.length > 0 ? next : undefined
}

export function normalizeFeedbackInput(raw: {
  category?: unknown
  message?: unknown
  name?: unknown
  email?: unknown
  pageContext?: unknown
}): FeedbackInput | null {
  if (!isFeedbackCategory(raw.category)) return null
  if (typeof raw.message !== 'string') return null

  const name =
    raw.name == null
      ? undefined
      : typeof raw.name === 'string'
        ? trimOptional(raw.name)
        : null
  const email =
    raw.email == null
      ? undefined
      : typeof raw.email === 'string'
        ? trimOptional(raw.email)?.toLowerCase()
        : null
  const pageContext =
    raw.pageContext == null
      ? undefined
      : typeof raw.pageContext === 'string'
        ? trimOptional(raw.pageContext)
        : null

  if (name === null || email === null || pageContext === null) return null

  return {
    category: raw.category,
    message: raw.message.trim(),
    name,
    email,
    pageContext,
  }
}

export type FeedbackValidationCode =
  | 'validation'
  | 'invalid_email'
  | 'header_injection'

export function validateFeedbackInput(
  input: FeedbackInput,
): FeedbackValidationCode | null {
  if (!isFeedbackCategory(input.category)) return 'validation'
  if (
    input.message.length < FEEDBACK_MESSAGE_MIN ||
    input.message.length > FEEDBACK_MESSAGE_MAX
  ) {
    return 'validation'
  }
  if (input.name && input.name.length > FEEDBACK_NAME_MAX) return 'validation'
  if (input.pageContext && input.pageContext.length > FEEDBACK_PAGE_CONTEXT_MAX) {
    return 'validation'
  }
  if (input.email) {
    if (input.email.length > FEEDBACK_EMAIL_MAX) return 'validation'
    if (!EMAIL_RE.test(input.email)) return 'invalid_email'
  }

  const subjectProbe = feedbackCategoryLabel(input.category)
  if (
    containsHeaderInjection(subjectProbe) ||
    (input.name && containsHeaderInjection(input.name)) ||
    (input.email && containsHeaderInjection(input.email))
  ) {
    return 'header_injection'
  }

  return null
}

export function buildFeedbackEmailText(options: {
  input: FeedbackInput
  timestampIso: string
}): string {
  const { input, timestampIso } = options
  const lines = [
    `Kategorie: ${feedbackCategoryLabel(input.category)}`,
    `Zeitpunkt: ${timestampIso}`,
    '',
    'Nachricht:',
    input.message,
  ]
  if (input.name) lines.push('', `Name: ${input.name}`)
  if (input.email) lines.push(`Antwort-E-Mail: ${input.email}`)
  if (input.pageContext) lines.push(`Thema / Seite: ${input.pageContext}`)
  return lines.join('\n')
}

export function buildFeedbackEmailHtml(options: {
  input: FeedbackInput
  timestampIso: string
}): string {
  const { input, timestampIso } = options
  const rows: Array<[string, string]> = [
    ['Kategorie', feedbackCategoryLabel(input.category)],
    ['Zeitpunkt', timestampIso],
    ['Nachricht', input.message],
  ]
  if (input.name) rows.push(['Name', input.name])
  if (input.email) rows.push(['Antwort-E-Mail', input.email])
  if (input.pageContext) rows.push(['Thema / Seite', input.pageContext])

  const body = rows
    .map(
      ([label, value]) =>
        `<tr><th align="left" style="padding:4px 12px 4px 0;vertical-align:top;">${escapeHtml(label)}</th><td style="padding:4px 0;white-space:pre-wrap;">${escapeHtml(value)}</td></tr>`,
    )
    .join('')

  return `<!DOCTYPE html><html><body><h1>FibuFlow Feedback</h1><table>${body}</table></body></html>`
}
