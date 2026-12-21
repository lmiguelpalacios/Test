import { learningTasks, learningTaskMaxPoints } from '../../data/learning-tasks'
import type { LearningState } from '../../types/learning'
import type { UnifiedLearningTask } from '../../types/unified-task'
import { toUnifiedLearningTask } from '../toUnified'
import { CATALOG_EXERCISES } from './exercises.generated'
import { LT_THEME_MAP } from './lt-theme-map'
import { EXERCISE_THEMES, type ExerciseTheme } from './themes'
import type { AmountKind, CatalogExercise, ExerciseType, VatMode } from './types'
import { isTaxLineAccount } from '../../accounting/vat'

export { EXERCISE_THEMES, type ExerciseTheme } from './themes'
export {
  EXERCISE_DIFFICULTY_LABELS,
  EXERCISE_TYPE_LABELS,
  VAT_MODE_LABELS,
  type AmountKind,
  type CatalogExercise,
  type ExerciseType,
  type VatMode,
} from './types'
export { CATALOG_EXERCISES } from './exercises.generated'
export { LT_THEME_MAP } from './lt-theme-map'

export interface PracticeTask extends UnifiedLearningTask {
  themeId: string
  vatMode: VatMode
  amountKind: AmountKind
  exerciseType: ExerciseType
  sourceRef?: string
  maxPoints?: number
  number?: number
}

function catalogToPractice(task: CatalogExercise): PracticeTask {
  const solution =
    task.validationStatus === 'key-ready' && task.expectedLines.length > 0
      ? task.expectedLines
          .map((line) => `${line.accountNumber} ${line.side} ${(line.amountCents / 100).toFixed(2)}`)
          .join('; ')
      : undefined

  return {
    id: task.id,
    title: task.title,
    topic: task.themeId,
    difficulty: task.difficulty,
    prompt: task.prompt,
    relevantAccounts: task.relevantAccounts,
    expectedLines: task.expectedLines,
    solution,
    explanation: task.explanation,
    validationStatus: task.validationStatus,
    source: 'course-pdf',
    kind: task.exerciseType === 'booking' ? 'booking' : undefined,
    themeId: task.themeId,
    vatMode: task.vatMode,
    amountKind: task.amountKind,
    exerciseType: task.exerciseType,
    sourceRef: task.sourceRef,
    maxPoints: task.validationStatus === 'key-ready' && task.expectedLines.length > 0 ? 4 : undefined,
  }
}

function ltToPractice(task: ReturnType<typeof toUnifiedLearningTask>, number?: number, maxPoints?: number): PracticeTask {
  const mapped = LT_THEME_MAP[task.id]
  const themeId = mapped?.themeId ?? 'grundlagen'
  const vatMode = mapped?.vatMode ?? (task.expectedLines.some((line) => isTaxLineAccount(line.accountNumber)) ? 'mit' : 'ohne')
  const amountKind = mapped?.amountKind ?? (vatMode === 'ohne' ? 'ohne USt' : 'netto')

  let exerciseType: ExerciseType = 'booking'
  if (task.kind === 't_accounts') exerciseType = 't_accounts'
  else if (task.kind === 'bilanz') exerciseType = 'bilanz'
  else if (task.kind === 'guv') exerciseType = 'guv'
  else if (task.kind === 'fall') exerciseType = 'fall'

  return {
    ...task,
    themeId,
    vatMode,
    amountKind,
    exerciseType,
    sourceRef: 'src/data/learning-tasks.ts (Demo lt-*)',
    number,
    maxPoints,
  }
}

/** Ob eine Demo-Aufgabe mit Vorsteuer/Umsatzsteuer bewertet wird. */
export function practiceVatEnabledForTask(task: {
  id: string
  vatMode?: VatMode
  topic?: string
}): boolean {
  if (task.vatMode) return task.vatMode === 'mit'
  const mapped = LT_THEME_MAP[task.id]
  if (mapped) return mapped.vatMode === 'mit'
  return task.topic === 'ust_vst' || task.id === 'lt-08' || task.id === 'lt-09'
}

/** Vollständiger Übungskatalog: lt-01…lt-15 plus kursgestützte Aufgaben. */
export function buildPracticeCatalog(_vatEnabled = true): PracticeTask[] {
  const demo = learningTasks.map((task) => {
    const vatEnabled = practiceVatEnabledForTask(task)
    return ltToPractice(
      toUnifiedLearningTask(task, { vatEnabled }),
      task.number,
      learningTaskMaxPoints(task, vatEnabled),
    )
  })

  const course = CATALOG_EXERCISES.map(catalogToPractice)
  return [...demo, ...course]
}

export function getPracticeTask(
  id: string,
  _vatEnabled = true,
): PracticeTask | undefined {
  return buildPracticeCatalog().find((task) => task.id === id)
}

export interface ThemeSummary {
  theme: ExerciseTheme
  tasks: PracticeTask[]
  taskCount: number
  keyReadyCount: number
  contradictoryCount: number
  noSolutionCount: number
  completedCount: number
  difficultyMix: { leicht: number; mittel: number; schwer: number }
  mitUstCount: number
  ohneUstCount: number
}

export function buildThemeSummaries(
  _vatEnabled: boolean,
  learning: LearningState,
): ThemeSummary[] {
  const catalog = buildPracticeCatalog()
  const progressById = new Map(learning.progress.map((item) => [item.taskId, item]))

  return EXERCISE_THEMES.map((theme) => {
    const tasks = catalog.filter((task) => task.themeId === theme.id)
    const difficultyMix = { leicht: 0, mittel: 0, schwer: 0 }
    let completedCount = 0
    let keyReadyCount = 0
    let contradictoryCount = 0
    let noSolutionCount = 0
    let mitUstCount = 0
    let ohneUstCount = 0

    for (const task of tasks) {
      difficultyMix[task.difficulty] += 1
      if (task.validationStatus === 'key-ready') keyReadyCount += 1
      else if (task.validationStatus === 'contradictory') contradictoryCount += 1
      else noSolutionCount += 1
      if (task.vatMode === 'mit') mitUstCount += 1
      else ohneUstCount += 1
      if (progressById.get(task.id)?.completed) completedCount += 1
    }

    return {
      theme,
      tasks,
      taskCount: tasks.length,
      keyReadyCount,
      contradictoryCount,
      noSolutionCount,
      completedCount,
      difficultyMix,
      mitUstCount,
      ohneUstCount,
    }
  }).filter((summary) => summary.taskCount > 0)
}

export function filterPracticeTasks(
  tasks: readonly PracticeTask[],
  filters: {
    difficulty?: 'alle' | PracticeTask['difficulty']
    exerciseType?: 'alle' | ExerciseType
    vatMode?: 'alle' | VatMode
    includeCompleted?: boolean
    progressById?: Map<string, { completed: boolean }>
  },
): PracticeTask[] {
  return tasks.filter((task) => {
    if (filters.difficulty && filters.difficulty !== 'alle' && task.difficulty !== filters.difficulty) {
      return false
    }
    if (
      filters.exerciseType &&
      filters.exerciseType !== 'alle' &&
      task.exerciseType !== filters.exerciseType
    ) {
      return false
    }
    if (filters.vatMode && filters.vatMode !== 'alle' && task.vatMode !== filters.vatMode) {
      return false
    }
    if (filters.includeCompleted === false && filters.progressById) {
      if (filters.progressById.get(task.id)?.completed) return false
    }
    return true
  })
}

/** Assert: ohne-USt key-ready tasks must not touch 260/480. */
export function assertOhneUstIntegrity(tasks: readonly CatalogExercise[] = CATALOG_EXERCISES): string[] {
  const issues: string[] = []
  for (const task of tasks) {
    if (task.vatMode !== 'ohne') continue
    if (task.validationStatus !== 'key-ready') continue
    for (const line of task.expectedLines) {
      if (isTaxLineAccount(line.accountNumber)) {
        issues.push(`${task.id}: ohne-USt Schlüssel trifft Steuerkonto ${line.accountNumber}`)
      }
    }
    if (task.amountKind !== 'ohne USt') {
      issues.push(`${task.id}: ohne-USt Aufgabe sollte amountKind „ohne USt“ tragen`)
    }
  }
  return issues
}
