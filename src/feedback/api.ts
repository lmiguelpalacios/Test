import {
  normalizeFeedbackInput,
  validateFeedbackInput,
} from './rules'
import {
  FEEDBACK_API_PATH,
  type FeedbackInput,
  type SubmitFeedbackResult,
} from './types'

async function readJson(
  response: Response,
): Promise<Record<string, unknown> | null> {
  try {
    const parsed = (await response.json()) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {
    /* ignore */
  }
  return null
}

export async function submitFeedback(options: {
  input: FeedbackInput
  /** Honeypot — must be empty for humans. */
  companyUrl?: string
}): Promise<SubmitFeedbackResult> {
  const normalized = normalizeFeedbackInput(options.input)
  if (!normalized) {
    return { ok: false, reason: 'validation' }
  }
  const validation = validateFeedbackInput(normalized)
  if (validation === 'invalid_email') {
    return { ok: false, reason: 'invalid_email' }
  }
  if (validation) {
    return { ok: false, reason: 'validation' }
  }

  try {
    const response = await fetch(FEEDBACK_API_PATH, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        category: normalized.category,
        message: normalized.message,
        name: normalized.name ?? '',
        email: normalized.email ?? '',
        pageContext: normalized.pageContext ?? '',
        companyUrl: options.companyUrl ?? '',
      }),
    })
    const payload = await readJson(response)
    if (!payload) {
      return { ok: false, reason: 'unavailable' }
    }
    if (payload.ok === true) {
      return { ok: true }
    }
    const code = typeof payload.code === 'string' ? payload.code : ''
    if (
      code === 'validation' ||
      code === 'invalid_email' ||
      code === 'spam' ||
      code === 'rate_limited' ||
      code === 'missing_secrets' ||
      code === 'email_failed'
    ) {
      return { ok: false, reason: code }
    }
    if (response.status === 429) {
      return { ok: false, reason: 'rate_limited' }
    }
    if (response.status === 503 || response.status === 502) {
      return {
        ok: false,
        reason: code === 'missing_secrets' ? 'missing_secrets' : 'email_failed',
      }
    }
    return { ok: false, reason: 'unavailable' }
  } catch {
    return { ok: false, reason: 'unavailable' }
  }
}
