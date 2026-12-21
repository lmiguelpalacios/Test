import {
  TOPIC_COOLDOWN_MS,
  TOPIC_DAILY_LIMIT,
  LOCAL_TOPIC_USER_ID,
  type TopicSuggestion,
  type TopicSuggestionInput,
  type TopicSuggestionStatus,
} from './types'
import {
  isTopicSuggestionCategory,
  isTopicSuggestionLevel,
  isTopicSuggestionStatus,
  normalizeTopicSuggestionInput,
  TOPIC_ERROR_MESSAGES,
  validateTopicSuggestionInput,
} from './rules'

const STORAGE_KEY = 'fibuflow.demoTopicSuggestions'

type KvStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

let storageOverride: KvStorage | null = null

export function setDemoTopicSuggestionStorage(storage: KvStorage | null): void {
  storageOverride = storage
}

function getStorage(): KvStorage | null {
  if (storageOverride) return storageOverride
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage
    }
  } catch {
    /* ignore */
  }
  return null
}

function readAll(): TopicSuggestion[] {
  const storage = getStorage()
  if (!storage) return []
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isStoredSuggestion)
  } catch {
    return []
  }
}

function writeAll(rows: TopicSuggestion[]): void {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(rows))
  } catch {
    /* ignore */
  }
}

function isStoredSuggestion(value: unknown): value is TopicSuggestion {
  if (!value || typeof value !== 'object') return false
  const row = value as Record<string, unknown>
  return (
    typeof row.id === 'string' &&
    typeof row.userId === 'string' &&
    typeof row.category === 'string' &&
    isTopicSuggestionCategory(row.category) &&
    typeof row.title === 'string' &&
    typeof row.description === 'string' &&
    (row.targetLevel === null ||
      (typeof row.targetLevel === 'string' && isTopicSuggestionLevel(row.targetLevel))) &&
    typeof row.status === 'string' &&
    isTopicSuggestionStatus(row.status) &&
    typeof row.createdAt === 'string' &&
    typeof row.updatedAt === 'string'
  )
}

export function clearDemoTopicSuggestions(): void {
  writeAll([])
}

export function listDemoTopicSuggestions(userId?: string): TopicSuggestion[] {
  const rows = readAll().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  if (!userId) return rows
  return rows.filter((row) => row.userId === userId)
}

export function submitDemoTopicSuggestion(
  input: TopicSuggestionInput,
  userId = LOCAL_TOPIC_USER_ID,
  now = Date.now(),
):
  | { ok: true; suggestion: TopicSuggestion }
  | { ok: false; code: keyof typeof TOPIC_ERROR_MESSAGES; message: string } {
  const error = validateTopicSuggestionInput(input)
  if (error) {
    return { ok: false, code: error, message: TOPIC_ERROR_MESSAGES[error] }
  }
  const normalized = normalizeTopicSuggestionInput(input)
  const rows = readAll()
  const own = rows.filter((row) => row.userId === userId)
  const latest = own
    .map((row) => Date.parse(row.createdAt))
    .filter((value) => Number.isFinite(value))
    .sort((a, b) => b - a)[0]
  if (latest && now - latest < TOPIC_COOLDOWN_MS) {
    return {
      ok: false,
      code: 'topic_suggestion_cooldown',
      message: TOPIC_ERROR_MESSAGES.topic_suggestion_cooldown,
    }
  }
  const dayAgo = now - 24 * 60 * 60 * 1000
  const daily = own.filter((row) => Date.parse(row.createdAt) > dayAgo).length
  if (daily >= TOPIC_DAILY_LIMIT) {
    return {
      ok: false,
      code: 'topic_suggestion_daily_limit',
      message: TOPIC_ERROR_MESSAGES.topic_suggestion_daily_limit,
    }
  }

  const stamp = new Date(now).toISOString()
  const suggestion: TopicSuggestion = {
    id: `local-${now}-${Math.random().toString(16).slice(2)}`,
    userId,
    category: normalized.category as TopicSuggestion['category'],
    title: normalized.title,
    description: normalized.description,
    targetLevel: normalized.targetLevel as TopicSuggestion['targetLevel'],
    status: 'new',
    triageNotes: null,
    duplicateOf: null,
    createdAt: stamp,
    updatedAt: stamp,
  }
  writeAll([suggestion, ...rows])
  return { ok: true, suggestion }
}

export function updateDemoTopicSuggestionTriage(options: {
  id: string
  status: string
  triageNotes?: string | null
  duplicateOf?: string | null
}):
  | { ok: true; suggestion: TopicSuggestion }
  | { ok: false; code: keyof typeof TOPIC_ERROR_MESSAGES; message: string } {
  if (!isTopicSuggestionStatus(options.status)) {
    return {
      ok: false,
      code: 'invalid_status',
      message: TOPIC_ERROR_MESSAGES.invalid_status,
    }
  }
  const rows = readAll()
  const index = rows.findIndex((row) => row.id === options.id)
  if (index < 0) {
    return { ok: false, code: 'not_found', message: TOPIC_ERROR_MESSAGES.not_found }
  }
  const current = rows[index]!
  const next: TopicSuggestion = {
    ...current,
    status: options.status as TopicSuggestionStatus,
    triageNotes: options.triageNotes?.trim() ? options.triageNotes.trim() : null,
    duplicateOf: options.duplicateOf?.trim() ? options.duplicateOf.trim() : null,
    updatedAt: new Date().toISOString(),
  }
  rows[index] = next
  writeAll(rows)
  return { ok: true, suggestion: next }
}
