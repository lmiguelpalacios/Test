import { describe, expect, it } from 'vitest'
import schuleSource from './SchulePage.tsx?raw'

describe('/schule Honeypot', () => {
  it('hält das Company-URL-Feld versteckt (aria-hidden, tabIndex -1)', () => {
    expect(schuleSource).toContain('Company URL')
    expect(schuleSource).toContain('name="company_url"')
    expect(schuleSource).toContain('aria-hidden="true"')
    expect(schuleSource).toContain('tabIndex={-1}')
    expect(schuleSource).toContain('autoComplete="off"')
    expect(schuleSource).toContain('school-contact-honeypot')
    // Outside the visible grid so CSS absolute positioning cannot leave a gap.
    const honeypotIndex = schuleSource.indexOf('school-contact-honeypot')
    const gridIndex = schuleSource.indexOf('school-contact-grid')
    expect(honeypotIndex).toBeGreaterThan(-1)
    expect(gridIndex).toBeGreaterThan(-1)
    expect(honeypotIndex).toBeLessThan(gridIndex)
  })
})
