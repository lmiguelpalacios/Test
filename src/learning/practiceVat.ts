import { LT_THEME_MAP } from './catalog/lt-theme-map'
import type { LearningTask } from '../types/learning'

/** Demo-Aufgaben folgen ihrem eigenen USt-Modus, nicht einem globalen Schalter. */
export function vatEnabledForLearningTask(task: LearningTask): boolean {
  const mapped = LT_THEME_MAP[task.id]
  if (mapped) return mapped.vatMode === 'mit'
  if (task.kind === 'booking') return task.solution.vatRate > 0
  return true
}
