/** Strict allowlist for feedback categories (form values). */
export const FEEDBACK_CATEGORIES = [
  'fehler',
  'verbesserung',
  'aufgabe',
  'sonstiges',
] as const

export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number]

export const FEEDBACK_CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  fehler: 'Fehler melden',
  verbesserung: 'Verbesserungsvorschlag',
  aufgabe: 'Aufgabe / Inhalt',
  sonstiges: 'Sonstiges',
}

export interface FeedbackInput {
  category: FeedbackCategory
  message: string
  name?: string
  email?: string
  pageContext?: string
}

export type SubmitFeedbackResult =
  | { ok: true }
  | {
      ok: false
      reason:
        | 'validation'
        | 'invalid_email'
        | 'spam'
        | 'rate_limited'
        | 'missing_secrets'
        | 'email_failed'
        | 'unavailable'
    }

export const FEEDBACK_API_PATH = '/api/feedback'

/** WhatsApp Business deep link with prefilled German greeting. */
export const FEEDBACK_WHATSAPP_URL =
  'https://wa.me/491777538902?text=Hallo%20FibuFlow-Team%2C%20ich%20habe%20Feedback%3A%20'

export const FEEDBACK_MESSAGE_MIN = 10
export const FEEDBACK_MESSAGE_MAX = 3000
export const FEEDBACK_NAME_MAX = 120
export const FEEDBACK_EMAIL_MAX = 254
export const FEEDBACK_PAGE_CONTEXT_MAX = 200
