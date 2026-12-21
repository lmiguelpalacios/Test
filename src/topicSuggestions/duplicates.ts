import { ABSCHLUSS_EXERCISES, abschlussExercisePath } from '../learning/abschlussExercises'
import { EXERCISE_THEMES } from '../learning/catalog'
import {
  KENNZAHL_FORMULAS,
  KENNZAHLEN_EXERCISES,
  kennzahlenExercisePath,
} from '../learning/kennzahlenExercises'
import { LERNZETTEL, lernzettelPath } from '../learning/lernzettel'
import { listAbschlussPracticeTasks, practiceTaskPath } from '../learning/uebenHub'
import type { TopicDuplicateHint } from './types'

interface DuplicateCandidate {
  kind: TopicDuplicateHint['kind']
  title: string
  href: string
  kindLabel: string
  haystack: string
}

const KIND_LABELS: Record<TopicDuplicateHint['kind'], string> = {
  theme: 'Übungen',
  lernzettel: 'Lernzettel',
  abschluss: 'Abschlussübung',
  kennzahlen: 'Kennzahlenübung',
}

export function normalizeTopicMatchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function tokens(value: string): string[] {
  return normalizeTopicMatchText(value)
    .split(' ')
    .filter((token) => token.length >= 5)
}

function scoreMatch(query: string, candidate: DuplicateCandidate): number {
  const normalizedQuery = normalizeTopicMatchText(query)
  if (normalizedQuery.length < 4) return 0
  const title = normalizeTopicMatchText(candidate.title)
  const haystack = normalizeTopicMatchText(candidate.haystack)
  if (!title || !haystack) return 0
  if (title === normalizedQuery) return 100
  if (title.includes(normalizedQuery) || haystack.includes(normalizedQuery)) {
    return 80
  }
  if (normalizedQuery.includes(title) && title.length >= 8) return 70

  const queryTokens = tokens(query)
  if (queryTokens.length === 0) return 0
  const hits = queryTokens.filter((token) => haystack.includes(token))
  if (hits.length === 0) return 0
  if (hits.length === queryTokens.length) return 60
  if (hits.some((token) => token.length >= 8)) return 50
  return hits.length >= 2 ? 40 : 0
}

function catalog(): DuplicateCandidate[] {
  const items: DuplicateCandidate[] = []

  for (const theme of EXERCISE_THEMES) {
    items.push({
      kind: 'theme',
      title: theme.title,
      href: `/ueben/themen/${theme.id}`,
      kindLabel: KIND_LABELS.theme,
      haystack: `${theme.title} ${theme.description} ${theme.id}`,
    })
  }

  for (const sheet of LERNZETTEL) {
    items.push({
      kind: 'lernzettel',
      title: sheet.title,
      href: lernzettelPath(sheet.id),
      kindLabel: KIND_LABELS.lernzettel,
      haystack: `${sheet.title} ${sheet.kicker} ${sheet.merksatz} ${sheet.id} ${sheet.rules
        .map((rule) => rule.title)
        .join(' ')}`,
    })
  }

  for (const task of ABSCHLUSS_EXERCISES) {
    items.push({
      kind: 'abschluss',
      title: task.title,
      href: abschlussExercisePath(task.id),
      kindLabel: KIND_LABELS.abschluss,
      haystack: `${task.title} ${task.prompt} ${task.id}`,
    })
  }

  for (const task of listAbschlussPracticeTasks()) {
    items.push({
      kind: 'abschluss',
      title: task.title,
      href: practiceTaskPath(task),
      kindLabel: KIND_LABELS.abschluss,
      haystack: `${task.title} ${task.prompt} ${task.id}`,
    })
  }

  for (const formula of Object.values(KENNZAHL_FORMULAS)) {
    items.push({
      kind: 'kennzahlen',
      title: formula.title,
      href: '/ueben/kennzahlen',
      kindLabel: KIND_LABELS.kennzahlen,
      haystack: `${formula.title} ${formula.numerator} ${formula.denominator} ${formula.id}`,
    })
  }

  for (const task of KENNZAHLEN_EXERCISES) {
    items.push({
      kind: 'kennzahlen',
      title: task.title,
      href: kennzahlenExercisePath(task.id),
      kindLabel: KIND_LABELS.kennzahlen,
      haystack: `${task.title} ${task.prompt} ${task.id}`,
    })
  }

  return items
}

const CATALOG = catalog()

export function findTopicDuplicateHint(title: string): TopicDuplicateHint | null {
  const query = title.trim()
  if (normalizeTopicMatchText(query).length < 4) return null

  let best: { candidate: DuplicateCandidate; score: number } | null = null
  for (const candidate of CATALOG) {
    const score = scoreMatch(query, candidate)
    if (score < 50) continue
    if (
      !best ||
      score > best.score ||
      (score === best.score && candidate.kind === 'lernzettel')
    ) {
      best = { candidate, score }
    }
  }
  if (!best) return null
  return {
    kind: best.candidate.kind,
    title: best.candidate.title,
    href: best.candidate.href,
    kindLabel: best.candidate.kindLabel,
  }
}

export function topicDuplicateHintText(): string {
  return 'Dazu gibt es bereits einen Lernzettel / Übungen:'
}
