import { describe, expect, it } from 'vitest'
import {
  formatDecimalDe,
  parseDecimalInput,
  ratioPercent,
  roundHalfUp,
  withinTolerance,
} from './practiceNumbers'

describe('practiceNumbers', () => {
  it('parst Komma- und Punktschreibweise inklusive Prozentzeichen', () => {
    expect(parseDecimalInput('40,5')).toBe(40.5)
    expect(parseDecimalInput('40.5')).toBe(40.5)
    expect(parseDecimalInput(' 40,50 % ')).toBe(40.5)
    expect(parseDecimalInput('33,3')).toBe(33.3)
    expect(parseDecimalInput('63.700,00')).toBe(63700)
    expect(parseDecimalInput('1.980')).toBe(1980)
    expect(parseDecimalInput('')).toBeNull()
    expect(parseDecimalInput('abc')).toBeNull()
    expect(parseDecimalInput('40,5,1')).toBeNull()
  })

  it('rundet kaufmännisch auf eine Nachkommastelle', () => {
    expect(roundHalfUp(81.818181, 1)).toBe(81.8)
    expect(roundHalfUp(33.333333, 1)).toBe(33.3)
    expect(roundHalfUp(49.090909, 1)).toBe(49.1)
    expect(roundHalfUp(18.333333, 1)).toBe(18.3)
    expect(roundHalfUp(7.416666, 1)).toBe(7.4)
    expect(roundHalfUp(212.5, 1)).toBe(212.5)
  })

  it('akzeptiert die Toleranz von 0,1 Prozentpunkten', () => {
    expect(withinTolerance(81.8, 81.8, 0.1)).toBe(true)
    expect(withinTolerance(81.85, 81.8, 0.1)).toBe(true)
    expect(withinTolerance(81.7, 81.8, 0.1)).toBe(true)
    expect(withinTolerance(81.6, 81.8, 0.1)).toBe(false)
  })

  it('rechnet Quoten als Zähler durch Nenner mal 100', () => {
    expect(ratioPercent(55_000, 100_000)).toBe(55)
    expect(ratioPercent(5_500_000, 10_000_000)).toBe(55)
    expect(ratioPercent(45_000, 55_000)).toBeCloseTo(81.818181, 5)
    expect(formatDecimalDe(55, 1)).toBe('55,0')
  })
})
