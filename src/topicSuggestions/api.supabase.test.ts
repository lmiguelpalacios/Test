import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearDemoTopicSuggestions,
  listDemoTopicSuggestions,
  setDemoTopicSuggestionStorage,
  submitDemoTopicSuggestion,
} from './localStore'

const getSupabaseClient = vi.fn()

vi.mock('../supabase/client', () => ({
  getSupabaseClient: () => getSupabaseClient(),
}))

function createMemoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear() {
      map.clear()
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null
    },
    key(index: number) {
      return [...map.keys()][index] ?? null
    },
    removeItem(key: string) {
      map.delete(key)
    },
    setItem(key: string, value: string) {
      map.set(key, value)
    },
  }
}

const validInput = {
  category: 'lernzettel',
  title: 'Skonto bei Anzahlungen',
  description: 'Bitte einen Lernzettel zu Skonto im Anzahlungsfall.',
}

describe('topic suggestions API supabase fail-closed', () => {
  beforeEach(() => {
    setDemoTopicSuggestionStorage(createMemoryStorage())
    clearDemoTopicSuggestions()
    getSupabaseClient.mockReset()
  })

  afterEach(() => {
    clearDemoTopicSuggestions()
    setDemoTopicSuggestionStorage(null)
  })

  it('fällt online nicht auf den Demo-Speicher zurück', async () => {
    submitDemoTopicSuggestion(validInput)
    getSupabaseClient.mockReturnValue(null)
    const { submitTopicSuggestion, listOwnTopicSuggestions } = await import('./api')

    expect(
      await submitTopicSuggestion({
        mode: 'supabase',
        userId: 'user-1',
        input: validInput,
      }),
    ).toEqual({
      ok: false,
      code: 'unavailable',
      message: 'Themenvorschläge sind gerade nicht verfügbar.',
    })
    expect(
      await listOwnTopicSuggestions({ mode: 'supabase', userId: 'user-1' }),
    ).toEqual({
      ok: false,
      code: 'unavailable',
      message: 'Themenvorschläge sind gerade nicht verfügbar.',
    })
    expect(listDemoTopicSuggestions()).toHaveLength(1)
  })

  it('ruft submit_topic_suggestion im Online-Modus auf', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: { ok: true, id: 'sug-1', status: 'new', created_at: '2026-12-21T00:00:00Z' },
      error: null,
    })
    const order = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'sug-1',
          user_id: 'user-1',
          category: 'lernzettel',
          title: 'Skonto bei Anzahlungen',
          description: 'Bitte einen Lernzettel zu Skonto im Anzahlungsfall.',
          target_level: null,
          status: 'new',
          triage_notes: null,
          duplicate_of: null,
          created_at: '2026-12-21T00:00:00Z',
          updated_at: '2026-12-21T00:00:00Z',
        },
      ],
      error: null,
    })
    const eq = vi.fn().mockReturnValue({ order })
    const select = vi.fn().mockReturnValue({ eq })
    getSupabaseClient.mockReturnValue({
      rpc,
      from: vi.fn().mockReturnValue({ select }),
    })

    const { submitTopicSuggestion } = await import('./api')
    const result = await submitTopicSuggestion({
      mode: 'supabase',
      userId: 'user-1',
      input: validInput,
    })
    expect(rpc).toHaveBeenCalledWith('submit_topic_suggestion', {
      p_category: 'lernzettel',
      p_title: 'Skonto bei Anzahlungen',
      p_description: 'Bitte einen Lernzettel zu Skonto im Anzahlungsfall.',
      p_target_level: null,
    })
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.suggestion.status).toBe('new')
    expect(listDemoTopicSuggestions()).toHaveLength(0)
  })
})
