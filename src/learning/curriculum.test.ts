import { describe, expect, it } from 'vitest'
import { createEmptyLearningState } from '../data/learning-tasks'
import {
  buildCurriculum,
  nextRecommendedUnit,
  statusLabel,
} from './curriculum'
import { COURSE_UNSOLVED_TASKS } from './unifiedTasks'

describe('curriculum', () => {
  it('groups only existing catalog tasks without inventing units', () => {
    const areas = buildCurriculum(true, createEmptyLearningState())
    const unitIds = areas.flatMap((area) => area.units.map((unit) => unit.id))
    expect(unitIds.some((id) => id.startsWith('lt-'))).toBe(true)
    for (const note of COURSE_UNSOLVED_TASKS) {
      expect(unitIds).toContain(note.id)
    }
    expect(new Set(unitIds).size).toBe(unitIds.length)
  })

  it('recommends the first incomplete key-ready unit', () => {
    const unit = nextRecommendedUnit(true, createEmptyLearningState())
    expect(unit?.validationStatus).toBe('key-ready')
    expect(unit?.source).toBe('lt')
  })

  it('labels validation statuses without inventing keys', () => {
    expect(statusLabel('key-ready')).toBe('Schlüsselreif')
    expect(statusLabel('contradictory')).toBe('Quellenkonflikt')
    expect(statusLabel('no-solution')).toBe('Ohne Lösung')
  })
})
