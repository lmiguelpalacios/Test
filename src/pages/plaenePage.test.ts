import { describe, expect, it } from 'vitest'
import { PLANS } from '../plans'
import plaeneSource from './PlaenePage.tsx?raw'

describe('/plaene Kundentexte', () => {
  it('enthält keine internen Entwickler-Strings', () => {
    const banned = ['handels', 'Preview-Branch', 'RPC', 'Migration auf']
    for (const token of banned) {
      expect(plaeneSource.toLowerCase()).not.toContain(token.toLowerCase())
    }
  })

  it('listet Ultra-Differenzierungsmerkmale auf der Karte', () => {
    expect(PLANS.ultra.highlights).toEqual([
      'Aufgaben-Generator',
      'Fehlerdiagnose',
      'Coaching-Hinweise',
      'Unbegrenzte Aufgaben',
    ])
    for (const point of PLANS.ultra.highlights ?? []) {
      expect(plaeneSource).toContain('plan.highlights')
      expect(point.length).toBeGreaterThan(0)
    }
  })

  it('zeigt das Ultra-Endedatum für Testgruppen- und Admin-Freischaltungen', () => {
    expect(plaeneSource).toContain('Ultra aktiv bis')
    expect(plaeneSource).toContain('resolvePlaeneUltraEndDate')
  })
})
