import {
  ABSCHLUSS_EXERCISES,
  ABSCHLUSS_TOPIC_LABELS,
  abschlussExercisePath,
  abschlussHint,
} from '../abschlussExercises'
import {
  buildPracticeCatalog,
  EXERCISE_THEMES,
  EXERCISE_TYPE_LABELS,
  type PracticeTask,
} from '../catalog'
import {
  KENNZAHLEN_EXERCISES,
  KENNZAHL_FORMULAS,
  kennzahlenExercisePath,
  kennzahlenHint,
} from '../kennzahlenExercises'
import {
  practiceTaskPath,
  UEBEN_HUB_CATEGORIES,
} from '../uebenHub'
import { searchDocuments } from './rank'
import type { SearchDocument, SearchHit } from './types'

function catalogTaskDocument(task: PracticeTask): SearchDocument {
  const theme = EXERCISE_THEMES.find((item) => item.id === task.themeId)
  const keywords = [
    task.id,
    task.themeId,
    theme?.title ?? '',
    EXERCISE_TYPE_LABELS[task.exerciseType],
    task.sourceRef ?? '',
    task.difficulty,
  ]
  return {
    id: `ueben:task:${task.id}`,
    surface: 'ueben',
    title: task.title,
    badge: theme?.title ?? 'Übung',
    href: practiceTaskPath(task),
    keywords,
    fulltext: [task.prompt, theme?.description ?? '', task.sourceRef ?? ''].join(' '),
    themeId: task.themeId,
    taskId: task.id,
  }
}

export function buildUebenSearchIndex(): SearchDocument[] {
  const docs: SearchDocument[] = []

  for (const category of UEBEN_HUB_CATEGORIES) {
    docs.push({
      id: `ueben:category:${category.id}`,
      surface: 'ueben',
      title: category.title,
      badge: 'Übungsbereich',
      href: category.path,
      keywords: [category.id, category.statusLabel],
      fulltext: category.description,
    })
  }

  for (const theme of EXERCISE_THEMES) {
    docs.push({
      id: `ueben:theme:${theme.id}`,
      surface: 'ueben',
      title: theme.title,
      badge: 'Thema',
      href: `/ueben/themen/${theme.id}`,
      keywords: [theme.id, theme.targetRange],
      fulltext: theme.description,
      themeId: theme.id,
    })
  }

  for (const task of buildPracticeCatalog()) {
    docs.push(catalogTaskDocument(task))
  }

  for (const task of KENNZAHLEN_EXERCISES) {
    const formula = KENNZAHL_FORMULAS[task.kennzahl]
    docs.push({
      id: `ueben:kennzahl:${task.id}`,
      surface: 'ueben',
      title: task.title,
      badge: 'BWL-Kennzahlen',
      href: kennzahlenExercisePath(task.id),
      keywords: [task.id, task.kennzahl, formula.title, 'Kennzahlen'],
      fulltext: [task.prompt, kennzahlenHint(task), formula.title].join(' '),
      taskId: task.id,
    })
  }

  for (const task of ABSCHLUSS_EXERCISES) {
    docs.push({
      id: `ueben:abschluss:${task.id}`,
      surface: 'ueben',
      title: task.title,
      badge: ABSCHLUSS_TOPIC_LABELS[task.topic],
      href: abschlussExercisePath(task.id),
      keywords: [task.id, task.topic, ABSCHLUSS_TOPIC_LABELS[task.topic]],
      fulltext: [task.prompt, abschlussHint(task)].join(' '),
      taskId: task.id,
    })
  }

  return docs
}

let cached: SearchDocument[] | null = null

export function uebenSearchIndex(): SearchDocument[] {
  cached ??= buildUebenSearchIndex()
  return cached
}

export function searchUeben(query: string, limit?: number): SearchHit[] {
  return searchDocuments(uebenSearchIndex(), query, limit)
}

export function serializeSearchIndex(docs: readonly SearchDocument[]): string {
  return JSON.stringify(docs)
}
