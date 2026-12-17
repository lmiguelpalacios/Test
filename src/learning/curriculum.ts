import { visibleLearningTasks, learningTaskMaxPoints } from '../data/learning-tasks'
import type { LearningState, LearningTopic } from '../types/learning'
import { LEARNING_TOPIC_LABELS } from '../types/learning'
import type { UnifiedLearningTask } from '../types/unified-task'
import { COURSE_UNSOLVED_TASKS, toUnifiedLearningTask } from './unifiedTasks'

/**
 * Kursgliederung nur aus vorhandenen Aufgaben und Kursnotizen.
 * Keine erfundenen Einheiten, Texte oder Buchungsschlüssel.
 */

export const COURSE_TOPIC_LABELS: Record<string, string> = {
  ...LEARNING_TOPIC_LABELS,
  wertberichtigung: 'Wertberichtigung',
  bestandsveraenderung: 'Bestandsveränderung',
  gwg: 'Geringwertige Wirtschaftsgüter',
  abschreibung: 'Abschreibung',
  fremdwährung: 'Fremdwährung',
  klausur: 'Klausur',
}

/** Reihenfolge der Lern-Themenbereiche (Demo-Aufgaben zuerst, dann Kursnotizen). */
export const TOPIC_AREA_ORDER: string[] = [
  'aktiv_passiv',
  'soll_haben',
  'geschaeftsvorfall',
  'wareneinkauf',
  'zahlung_lieferant',
  'warenverkauf',
  'zahlung_kunde',
  'ust_vst',
  'bilanz_guv',
  'wertberichtigung',
  'bestandsveraenderung',
  'abschreibung',
  'gwg',
  'fremdwährung',
  'klausur',
]

export interface CurriculumUnit {
  id: string
  title: string
  topic: string
  difficulty: UnifiedLearningTask['difficulty']
  prompt: string
  explanation?: string
  validationStatus: UnifiedLearningTask['validationStatus']
  source: UnifiedLearningTask['source']
  kind?: UnifiedLearningTask['kind']
  /** Nur bei Demo-Buchungsaufgaben mit Nummer. */
  number?: number
  maxPoints?: number
  practicePath: string | null
}

export interface TopicArea {
  id: string
  title: string
  units: CurriculumUnit[]
  completedCount: number
  startedCount: number
  keyReadyCount: number
}

function topicLabel(topic: string): string {
  return COURSE_TOPIC_LABELS[topic] ?? topic
}

function unitFromUnified(
  task: UnifiedLearningTask,
  maxPoints?: number,
  number?: number,
): CurriculumUnit {
  const practicePath =
    task.source === 'lt' ? `/ueben/aufgaben/${task.id}` : null
  return {
    id: task.id,
    title: task.title,
    topic: task.topic,
    difficulty: task.difficulty,
    prompt: task.prompt,
    explanation: task.explanation,
    validationStatus: task.validationStatus,
    source: task.source,
    kind: task.kind,
    number,
    maxPoints,
    practicePath,
  }
}

/** Sichtbarer Lernkatalog (Demo + Kursnotizen), gruppiert nach Thema. */
export function buildCurriculum(
  vatEnabled: boolean,
  learning: LearningState,
): TopicArea[] {
  const demoTasks = visibleLearningTasks(vatEnabled)
  const progressById = new Map(learning.progress.map((item) => [item.taskId, item]))

  const units: CurriculumUnit[] = [
    ...demoTasks.map((task) =>
      unitFromUnified(
        toUnifiedLearningTask(task),
        learningTaskMaxPoints(task, vatEnabled),
        task.number,
      ),
    ),
    ...COURSE_UNSOLVED_TASKS.map((task) => unitFromUnified(task)),
  ]

  const byTopic = new Map<string, CurriculumUnit[]>()
  for (const unit of units) {
    const list = byTopic.get(unit.topic) ?? []
    list.push(unit)
    byTopic.set(unit.topic, list)
  }

  const orderedIds = [
    ...TOPIC_AREA_ORDER.filter((id) => byTopic.has(id)),
    ...[...byTopic.keys()].filter((id) => !TOPIC_AREA_ORDER.includes(id)),
  ]

  return orderedIds.map((id) => {
    const areaUnits = byTopic.get(id) ?? []
    let completedCount = 0
    let startedCount = 0
    for (const unit of areaUnits) {
      const progress = progressById.get(unit.id)
      if (progress?.completed) completedCount += 1
      else if (progress && progress.attempts > 0) startedCount += 1
    }
    return {
      id,
      title: topicLabel(id),
      units: areaUnits,
      completedCount,
      startedCount,
      keyReadyCount: areaUnits.filter((u) => u.validationStatus === 'key-ready').length,
    }
  })
}

export function getTopicArea(
  topicId: string,
  vatEnabled: boolean,
  learning: LearningState,
): TopicArea | undefined {
  return buildCurriculum(vatEnabled, learning).find((area) => area.id === topicId)
}

export function getCurriculumUnit(
  unitId: string,
  vatEnabled: boolean,
  learning: LearningState,
): { area: TopicArea; unit: CurriculumUnit } | undefined {
  for (const area of buildCurriculum(vatEnabled, learning)) {
    const unit = area.units.find((item) => item.id === unitId)
    if (unit) return { area, unit }
  }
  return undefined
}

export function nextRecommendedUnit(
  vatEnabled: boolean,
  learning: LearningState,
): CurriculumUnit | undefined {
  const progressById = new Map(learning.progress.map((item) => [item.taskId, item]))
  for (const area of buildCurriculum(vatEnabled, learning)) {
    for (const unit of area.units) {
      if (unit.validationStatus !== 'key-ready') continue
      const progress = progressById.get(unit.id)
      if (!progress?.completed) return unit
    }
  }
  return undefined
}

export function lastTouchedUnit(
  vatEnabled: boolean,
  learning: LearningState,
): CurriculumUnit | undefined {
  if (learning.lastTaskId) {
    const found = getCurriculumUnit(learning.lastTaskId, vatEnabled, learning)
    if (found) return found.unit
  }

  const withAttempt = [...learning.progress]
    .filter((item) => item.lastAttemptAt)
    .sort((a, b) => (b.lastAttemptAt ?? '').localeCompare(a.lastAttemptAt ?? ''))

  for (const item of withAttempt) {
    const found = getCurriculumUnit(item.taskId, vatEnabled, learning)
    if (found) return found.unit
  }

  return undefined
}

export function isCoreLearningTopic(topic: string): topic is LearningTopic {
  return topic in LEARNING_TOPIC_LABELS
}

export function statusLabel(
  status: UnifiedLearningTask['validationStatus'],
): string {
  if (status === 'key-ready') return 'Schlüsselreif'
  if (status === 'contradictory') return 'Quellenkonflikt'
  return 'Ohne Lösung'
}
