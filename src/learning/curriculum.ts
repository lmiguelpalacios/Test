import type { LearningState } from '../types/learning'
import type { UnifiedLearningTask } from '../types/unified-task'
import {
  buildPracticeCatalog,
  buildThemeSummaries,
  EXERCISE_THEMES,
  getPracticeTask,
  isKeyReadySolution,
  type PracticeTask,
} from './catalog'
import { statusLabel as catalogStatusLabel } from './catalogStatus'

/**
 * Kursgliederung über die Übungsthemen aus EXERCISE_THEMES.
 * Keine erfundenen Einheiten, Texte oder Buchungsschlüssel.
 */

export const COURSE_TOPIC_LABELS: Record<string, string> = Object.fromEntries(
  EXERCISE_THEMES.map((theme) => [theme.id, theme.title]),
)

export const TOPIC_AREA_ORDER: string[] = EXERCISE_THEMES.map((theme) => theme.id)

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

function unitFromPractice(task: PracticeTask): CurriculumUnit {
  const practicePath = isKeyReadySolution(task)
    ? `/ueben/themen/${task.themeId}/${task.id}`
    : null
  return {
    id: task.id,
    title: task.title,
    topic: task.themeId,
    difficulty: task.difficulty,
    prompt: task.prompt,
    explanation: task.explanation,
    validationStatus: task.validationStatus,
    source: task.source,
    kind: task.kind,
    number: task.number,
    maxPoints: task.maxPoints,
    practicePath,
  }
}

/** Sichtbarer Lernkatalog, gruppiert nach den Übungsthemen. */
export function buildCurriculum(
  vatEnabled: boolean,
  learning: LearningState,
): TopicArea[] {
  const progressById = new Map(learning.progress.map((item) => [item.taskId, item]))
  const summaries = buildThemeSummaries(vatEnabled, learning)

  return summaries.map((summary) => {
    const areaUnits = summary.tasks.map(unitFromPractice)
    let completedCount = 0
    let startedCount = 0
    for (const unit of areaUnits) {
      const progress = progressById.get(unit.id)
      if (progress?.completed) completedCount += 1
      else if (progress && progress.attempts > 0) startedCount += 1
    }
    return {
      id: summary.theme.id,
      title: summary.theme.title,
      units: areaUnits,
      completedCount,
      startedCount,
      keyReadyCount: summary.keyReadyCount,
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
      if (!unit.practicePath) continue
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

export function isCoreLearningTopic(topic: string): boolean {
  return TOPIC_AREA_ORDER.includes(topic)
}

export function statusLabel(status: UnifiedLearningTask['validationStatus']): string {
  return catalogStatusLabel(status)
}

export function getPracticeUnit(
  taskId: string,
  vatEnabled: boolean,
): PracticeTask | undefined {
  return getPracticeTask(taskId, vatEnabled)
}

export function listPracticeUnits(vatEnabled: boolean): PracticeTask[] {
  return buildPracticeCatalog(vatEnabled)
}
