import { describe, expect, it } from 'vitest'
import { createEmptyLearningState } from '../data/learning-tasks'
import {
  buildCurriculum,
  nextRecommendedUnit,
  statusLabel,
} from './curriculum'
import { EXERCISE_THEMES } from './catalog'
import { COURSE_UNSOLVED_TASKS } from './unifiedTasks'

describe('curriculum', () => {
  it('gruppiert nach den 11 Übungsthemen ohne erfundene Einheiten', () => {
    const areas = buildCurriculum(true, createEmptyLearningState())
    expect(areas.map((area) => area.id)).toEqual(EXERCISE_THEMES.map((theme) => theme.id))
    const unitIds = areas.flatMap((area) => area.units.map((unit) => unit.id))
    expect(unitIds.some((id) => id.startsWith('lt-'))).toBe(true)
    expect(unitIds.some((id) => id.startsWith('ex-'))).toBe(true)
    expect(new Set(unitIds).size).toBe(unitIds.length)
    expect(unitIds.length).toBeGreaterThanOrEqual(100)
  })

  it('hält Legacy-Kursnotiz-IDs für Kompatibilität erreichbar', () => {
    for (const note of COURSE_UNSOLVED_TASKS) {
      expect(note.id.startsWith('kurs-')).toBe(true)
      expect(['contradictory', 'no-solution']).toContain(note.validationStatus)
    }
  })

  it('empfiehlt die erste unvollständige schlüsselreife Einheit mit Übungspfad', () => {
    const unit = nextRecommendedUnit(true, createEmptyLearningState())
    expect(unit?.validationStatus).toBe('key-ready')
    expect(unit?.practicePath).toMatch(/^\/ueben\/themen\//)
  })

  it('labels validation statuses without inventing keys', () => {
    expect(statusLabel('key-ready')).toBe('Schlüsselreif')
    expect(statusLabel('contradictory')).toBe('Quellenkonflikt')
    expect(statusLabel('no-solution')).toBe('Ohne Lösung')
  })
})
