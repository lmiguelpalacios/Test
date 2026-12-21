import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  findTopicDuplicateHint,
  topicDuplicateHintText,
} from './duplicates'
import {
  clearDemoTopicSuggestions,
  listDemoTopicSuggestions,
  setDemoTopicSuggestionStorage,
  submitDemoTopicSuggestion,
} from './localStore'
import {
  TOPIC_STATUS_LABELS,
  topicStatusLabel,
  validateTopicSuggestionInput,
} from './rules'
import { TOPIC_SUGGESTION_STATUSES } from './types'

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
  category: 'buchungssaetze',
  title: '  Rückstellungen bilden und auflösen  ',
  description: '  Ich möchte Rückstellungen bilden und später auflösen üben.  ',
  targetLevel: 'mittel',
}

describe('Themenvorschlag Validierung', () => {
  it('nimmt gültige, getrimmte Eingaben an', () => {
    expect(validateTopicSuggestionInput(validInput)).toBeNull()
  })

  it('lehnt zu kurze Titel und Beschreibungen ab', () => {
    expect(
      validateTopicSuggestionInput({ ...validInput, title: 'Abc' }),
    ).toBe('invalid_title')
    expect(
      validateTopicSuggestionInput({ ...validInput, description: 'zu kurz' }),
    ).toBe('invalid_description')
  })

  it('lehnt unbekannte Kategorie und Stufe ab', () => {
    expect(
      validateTopicSuggestionInput({ ...validInput, category: 'steuer' }),
    ).toBe('invalid_category')
    expect(
      validateTopicSuggestionInput({ ...validInput, targetLevel: 'profi' }),
    ).toBe('invalid_target_level')
  })
})

describe('Themenvorschlag Duplikat-Hinweis', () => {
  it('findet bestehende Rückstellungsinhalte zum Beispieltitel', () => {
    const hint = findTopicDuplicateHint('Rückstellungen bilden und auflösen')
    expect(hint).not.toBeNull()
    expect(hint?.title.toLowerCase()).toContain('rückstellung')
    expect(hint?.href.startsWith('/')).toBe(true)
    expect(topicDuplicateHintText()).toBe(
      'Dazu gibt es bereits einen Lernzettel / Übungen:',
    )
    expect(topicDuplicateHintText()).not.toContain(hint!.title)
  })

  it('findet Kennzahlen und Abschlussaufgaben', () => {
    expect(findTopicDuplicateHint('Eigenkapitalquote')?.kind).toBe('kennzahlen')
    expect(
      findTopicDuplicateHint('Aktivkonto 280 Bank über 801 abschließen')?.kind,
    ).toBe('abschluss')
  })

  it('bleibt still bei unbekannten oder zu kurzen Titeln', () => {
    expect(findTopicDuplicateHint('Ab')).toBeNull()
    expect(findTopicDuplicateHint('Quantenphysik im Lager')).toBeNull()
  })
})

describe('Themenvorschlag Status und lokaler Speicher', () => {
  beforeEach(() => {
    setDemoTopicSuggestionStorage(createMemoryStorage())
    clearDemoTopicSuggestions()
  })

  afterEach(() => {
    clearDemoTopicSuggestions()
    setDemoTopicSuggestionStorage(null)
  })

  it('zeigt deutsche Status-Badges', () => {
    expect(TOPIC_SUGGESTION_STATUSES.map(topicStatusLabel)).toEqual([
      'Eingereicht',
      'Geprüft',
      'Bereits vorhanden',
      'Geplant',
      'Umgesetzt',
      'Abgelehnt',
    ])
    expect(TOPIC_STATUS_LABELS.new).toBe('Eingereicht')
  })

  it('speichert lokal und begrenzt die Rate', () => {
    const first = submitDemoTopicSuggestion(validInput, 'local-demo-user', 1_000)
    expect(first.ok).toBe(true)
    if (first.ok) {
      expect(first.suggestion.title).toBe('Rückstellungen bilden und auflösen')
      expect(first.suggestion.status).toBe('new')
    }
    const cooldown = submitDemoTopicSuggestion(
      { ...validInput, title: 'Zweiter Wunsch zum Testen' },
      'local-demo-user',
      1_500,
    )
    expect(cooldown.ok).toBe(false)
    if (!cooldown.ok) {
      expect(cooldown.code).toBe('topic_suggestion_cooldown')
    }

    for (let i = 2; i <= 5; i += 1) {
      const next = submitDemoTopicSuggestion(
        {
          ...validInput,
          title: `Weiterer Wunsch Nummer ${i}`,
        },
        'local-demo-user',
        1_000 + i * 61_000,
      )
      expect(next.ok).toBe(true)
    }
    const daily = submitDemoTopicSuggestion(
      { ...validInput, title: 'Sechster Wunsch Nummer 6' },
      'local-demo-user',
      1_000 + 6 * 61_000,
    )
    expect(daily.ok).toBe(false)
    if (!daily.ok) expect(daily.code).toBe('topic_suggestion_daily_limit')
    expect(listDemoTopicSuggestions('local-demo-user')).toHaveLength(5)
  })
})
