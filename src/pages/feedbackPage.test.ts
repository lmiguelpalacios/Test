import { describe, expect, it } from 'vitest'
import feedbackSource from './FeedbackPage.tsx?raw'
import appSource from '../App.tsx?raw'
import typesSource from '../feedback/types.ts?raw'

describe('/feedback page', () => {
  it('includes honeypot matching school-contact conventions', () => {
    expect(feedbackSource).toContain('Company URL')
    expect(feedbackSource).toContain('name="company_url"')
    expect(feedbackSource).toContain('aria-hidden="true"')
    expect(feedbackSource).toContain('tabIndex={-1}')
    expect(feedbackSource).toContain('autoComplete="off"')
    expect(feedbackSource).toContain('school-contact-honeypot')
  })

  it('catches unexpected submit errors with a German message', () => {
    expect(feedbackSource).toContain('} catch {')
    expect(feedbackSource).toContain(
      'Feedback konnte nicht gesendet werden. Bitte später erneut versuchen oder WhatsApp nutzen.',
    )
  })

  it('links to WhatsApp Business with prefilled text', () => {
    expect(feedbackSource).toContain('FEEDBACK_WHATSAPP_URL')
    expect(feedbackSource).toContain('target="_blank"')
    expect(feedbackSource).toContain('rel="noopener noreferrer"')
    expect(typesSource).toContain(
      'https://wa.me/491777538902?text=Hallo%20FibuFlow-Team%2C%20ich%20habe%20Feedback%3A%20',
    )
  })

  it('is registered as a public route outside AuthGate', () => {
    expect(appSource).toContain('PublicShell')
    expect(appSource).toContain('path="feedback"')
    expect(appSource).toContain('<Route element={<PublicShell />}>')
    expect(appSource).toContain('<Route element={<AuthenticatedApp />}>')
    const publicShellRoute = appSource.indexOf(
      '<Route element={<PublicShell />}>',
    )
    const authenticatedRoute = appSource.indexOf(
      '<Route element={<AuthenticatedApp />}>',
    )
    expect(publicShellRoute).toBeGreaterThan(-1)
    expect(authenticatedRoute).toBeGreaterThan(-1)
    expect(publicShellRoute).toBeLessThan(authenticatedRoute)
  })
})
