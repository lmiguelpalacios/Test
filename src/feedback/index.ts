export { submitFeedback } from './api'
export {
  buildFeedbackEmailHtml,
  buildFeedbackEmailText,
  containsHeaderInjection,
  escapeHtml,
  feedbackCategoryLabel,
  isFeedbackCategory,
  normalizeFeedbackInput,
  validateFeedbackInput,
} from './rules'
export {
  FEEDBACK_API_PATH,
  FEEDBACK_CATEGORIES,
  FEEDBACK_CATEGORY_LABELS,
  FEEDBACK_EMAIL_MAX,
  FEEDBACK_MESSAGE_MAX,
  FEEDBACK_MESSAGE_MIN,
  FEEDBACK_NAME_MAX,
  FEEDBACK_PAGE_CONTEXT_MAX,
  FEEDBACK_WHATSAPP_URL,
  type FeedbackCategory,
  type FeedbackInput,
  type SubmitFeedbackResult,
} from './types'
