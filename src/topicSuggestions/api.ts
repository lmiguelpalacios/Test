import type { DataBackendMode } from '../supabase/env'
import { getSupabaseClient } from '../supabase/client'
import {
  listDemoTopicSuggestions,
  submitDemoTopicSuggestion,
  updateDemoTopicSuggestionTriage,
} from './localStore'
import {
  isTopicSuggestionCategory,
  isTopicSuggestionLevel,
  isTopicSuggestionStatus,
  mapTopicSuggestionRpcError,
  TOPIC_ERROR_MESSAGES,
  validateTopicSuggestionInput,
} from './rules'
import {
  LOCAL_TOPIC_USER_ID,
  type ListTopicSuggestionsResult,
  type SubmitTopicSuggestionResult,
  type TopicSuggestion,
  type TopicSuggestionInput,
  type UpdateTopicSuggestionResult,
} from './types'

function mapRow(raw: Record<string, unknown>): TopicSuggestion | null {
  if (typeof raw.id !== 'string') return null
  if (typeof raw.user_id !== 'string' && typeof raw.userId !== 'string') return null
  const category = String(raw.category ?? '')
  const status = String(raw.status ?? '')
  if (!isTopicSuggestionCategory(category) || !isTopicSuggestionStatus(status)) {
    return null
  }
  const levelRaw = raw.target_level ?? raw.targetLevel
  const targetLevel =
    typeof levelRaw === 'string' && isTopicSuggestionLevel(levelRaw) ? levelRaw : null
  return {
    id: raw.id,
    userId: String(raw.user_id ?? raw.userId),
    category,
    title: String(raw.title ?? ''),
    description: String(raw.description ?? ''),
    targetLevel,
    status,
    triageNotes:
      typeof (raw.triage_notes ?? raw.triageNotes) === 'string'
        ? String(raw.triage_notes ?? raw.triageNotes)
        : null,
    duplicateOf:
      typeof (raw.duplicate_of ?? raw.duplicateOf) === 'string'
        ? String(raw.duplicate_of ?? raw.duplicateOf)
        : null,
    createdAt: String(raw.created_at ?? raw.createdAt ?? ''),
    updatedAt: String(raw.updated_at ?? raw.updatedAt ?? ''),
  }
}

export async function canManageTopicSuggestions(options: {
  mode: DataBackendMode
}): Promise<boolean> {
  if (options.mode === 'local') return true
  const client = getSupabaseClient()
  if (!client) return false
  const { data, error } = await client.rpc('is_platform_admin')
  if (error) return false
  return data === true
}

export async function submitTopicSuggestion(options: {
  mode: DataBackendMode
  input: TopicSuggestionInput
  userId?: string | null
}): Promise<SubmitTopicSuggestionResult> {
  const validation = validateTopicSuggestionInput(options.input)
  if (validation) {
    return {
      ok: false,
      code: validation,
      message: TOPIC_ERROR_MESSAGES[validation],
    }
  }

  if (options.mode === 'local') {
    return submitDemoTopicSuggestion(
      options.input,
      options.userId || LOCAL_TOPIC_USER_ID,
    )
  }

  if (!options.userId) {
    return {
      ok: false,
      code: 'not_authenticated',
      message: TOPIC_ERROR_MESSAGES.not_authenticated,
    }
  }

  const client = getSupabaseClient()
  if (!client) {
    return {
      ok: false,
      code: 'unavailable',
      message: TOPIC_ERROR_MESSAGES.unavailable,
    }
  }

  const { data, error } = await client.rpc('submit_topic_suggestion', {
    p_category: options.input.category,
    p_title: options.input.title,
    p_description: options.input.description,
    p_target_level: options.input.targetLevel || null,
  })
  if (error) {
    const mapped = mapTopicSuggestionRpcError(error.message)
    return { ok: false, ...mapped }
  }

  const payload = (data ?? {}) as Record<string, unknown>
  const listed = await listOwnTopicSuggestions({
    mode: 'supabase',
    userId: options.userId,
  })
  if (listed.ok) {
    const match = listed.suggestions.find((row) => row.id === payload.id)
    if (match) return { ok: true, suggestion: match }
  }

  return {
    ok: true,
    suggestion: {
      id: String(payload.id ?? ''),
      userId: options.userId,
      category: options.input.category as TopicSuggestion['category'],
      title: options.input.title.trim(),
      description: options.input.description.trim(),
      targetLevel: (options.input.targetLevel || null) as TopicSuggestion['targetLevel'],
      status: 'new',
      triageNotes: null,
      duplicateOf: null,
      createdAt: String(payload.created_at ?? new Date().toISOString()),
      updatedAt: String(payload.created_at ?? new Date().toISOString()),
    },
  }
}

export async function listOwnTopicSuggestions(options: {
  mode: DataBackendMode
  userId?: string | null
}): Promise<ListTopicSuggestionsResult> {
  if (options.mode === 'local') {
    return {
      ok: true,
      suggestions: listDemoTopicSuggestions(options.userId || LOCAL_TOPIC_USER_ID),
    }
  }
  if (!options.userId) {
    return { ok: true, suggestions: [] }
  }
  const client = getSupabaseClient()
  if (!client) {
    return {
      ok: false,
      code: 'unavailable',
      message: TOPIC_ERROR_MESSAGES.unavailable,
    }
  }
  const { data, error } = await client
    .from('topic_suggestions')
    .select(
      'id, user_id, category, title, description, target_level, status, triage_notes, duplicate_of, created_at, updated_at',
    )
    .eq('user_id', options.userId)
    .order('created_at', { ascending: false })
  if (error) {
    const mapped = mapTopicSuggestionRpcError(error.message)
    return { ok: false, ...mapped }
  }
  const suggestions = (data ?? [])
    .map((row) => mapRow(row as Record<string, unknown>))
    .filter((row): row is TopicSuggestion => row !== null)
  return { ok: true, suggestions }
}

export async function listAllTopicSuggestions(options: {
  mode: DataBackendMode
  status?: string | null
}): Promise<ListTopicSuggestionsResult> {
  if (options.mode === 'local') {
    const rows = listDemoTopicSuggestions()
    const filtered = options.status
      ? rows.filter((row) => row.status === options.status)
      : rows
    return { ok: true, suggestions: filtered }
  }
  const client = getSupabaseClient()
  if (!client) {
    return {
      ok: false,
      code: 'unavailable',
      message: TOPIC_ERROR_MESSAGES.unavailable,
    }
  }
  const { data, error } = await client.rpc('list_topic_suggestions', {
    p_status: options.status || null,
  })
  if (error) {
    const mapped = mapTopicSuggestionRpcError(error.message)
    return { ok: false, ...mapped }
  }
  const suggestions = (Array.isArray(data) ? data : [])
    .map((row) => mapRow(row as Record<string, unknown>))
    .filter((row): row is TopicSuggestion => row !== null)
  return { ok: true, suggestions }
}

export async function updateTopicSuggestionTriage(options: {
  mode: DataBackendMode
  id: string
  status: string
  triageNotes?: string | null
  duplicateOf?: string | null
}): Promise<UpdateTopicSuggestionResult> {
  if (options.mode === 'local') {
    return updateDemoTopicSuggestionTriage(options)
  }
  const client = getSupabaseClient()
  if (!client) {
    return {
      ok: false,
      code: 'unavailable',
      message: TOPIC_ERROR_MESSAGES.unavailable,
    }
  }
  const { error } = await client.rpc('update_topic_suggestion_triage', {
    p_id: options.id,
    p_status: options.status,
    p_triage_notes: options.triageNotes || null,
    p_duplicate_of: options.duplicateOf || null,
  })
  if (error) {
    const mapped = mapTopicSuggestionRpcError(error.message)
    return { ok: false, ...mapped }
  }
  const listed = await listAllTopicSuggestions({ mode: 'supabase' })
  if (!listed.ok) return listed
  const match = listed.suggestions.find((row) => row.id === options.id)
  if (!match) {
    return { ok: false, code: 'not_found', message: TOPIC_ERROR_MESSAGES.not_found }
  }
  return { ok: true, suggestion: match }
}
