import { describe, expect, it } from 'vitest'
import noticeSource from '../components/UltraGrantNotice.tsx?raw'
import layoutSource from '../layout/AppLayout.tsx?raw'

describe('Ultra grant notice UI', () => {
  it('is a closable status notice in the authenticated layout', () => {
    expect(layoutSource).toContain('UltraGrantNotice')
    expect(noticeSource).toContain('role="status"')
    expect(noticeSource).toContain('Hinweis schließen')
    expect(noticeSource).toContain('to="/plaene"')
    expect(noticeSource).toContain("event.key === 'Escape'")
  })
})
