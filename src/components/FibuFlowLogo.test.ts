/** @vitest-environment happy-dom */
import { createElement, Fragment } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { act } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { FibuFlowLogo } from './FibuFlowLogo'
import authGateSource from './auth/AuthGate.tsx?raw'
import sidebarSource from '../layout/Sidebar.tsx?raw'
import topbarSource from '../layout/Topbar.tsx?raw'
import appLayoutSource from '../layout/AppLayout.tsx?raw'
import indexHtml from '../../index.html?raw'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('FibuFlowLogo', () => {
  it('renders a valid SVG mark with gradient, rounded tile, and F ribbons', () => {
    const html = renderToStaticMarkup(
      createElement(FibuFlowLogo, { size: 40, 'aria-hidden': true }),
    )
    expect(html).toContain('<svg')
    expect(html).toContain('viewBox="0 0 100 100"')
    expect(html).toContain('width="40"')
    expect(html).toContain('height="40"')
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('<linearGradient')
    expect(html).toContain('stop-color="#2C3294"')
    expect(html).toContain('stop-color="#1D68C4"')
    expect(html).toContain('stop-color="#00B8D9"')
    expect(html).toContain('rx="22"')
    expect(html).toMatch(/url\(#fibuflow-logo-gradient-[^)]+\)/)
    expect(html.match(/<path /g)?.length).toBe(2)
  })

  it('uses unique linearGradient IDs across multiple instances', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    await act(async () => {
      root.render(
        createElement(
          Fragment,
          null,
          createElement(FibuFlowLogo, { size: 24 }),
          createElement(FibuFlowLogo, { size: 32 }),
          createElement(FibuFlowLogo, { size: 48 }),
        ),
      )
    })

    const gradients = [...host.querySelectorAll('linearGradient')]
    expect(gradients).toHaveLength(3)
    const ids = gradients.map((node) => node.id)
    expect(new Set(ids).size).toBe(3)
    for (const id of ids) {
      expect(id.startsWith('fibuflow-logo-gradient-')).toBe(true)
      expect(host.querySelector(`rect[fill="url(#${id})"]`)).toBeTruthy()
    }

    root.unmount()
    host.remove()
  })
})

describe('FibuFlow logo integration', () => {
  it('wires SVG and PNG icons in index.html', () => {
    expect(indexHtml).toContain('rel="icon" type="image/svg+xml" href="/fibuflow-logo.svg"')
    expect(indexHtml).toContain(
      'rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png"',
    )
    expect(indexHtml).toContain(
      'rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png"',
    )
  })

  it('shows the logo on the auth card', async () => {
    expect(authGateSource).toContain('FibuFlowLogo')
    expect(authGateSource).toContain('auth-brand')

    vi.resetModules()
    vi.doMock('../auth/AuthContext', () => ({
      useAuth: () => ({
        mode: 'supabase',
        loading: false,
        user: null,
        session: null,
        signInWithPassword: async () => ({ ok: true as const }),
        signUpWithPassword: async () => ({ ok: true as const }),
        signOut: async () => undefined,
      }),
    }))
    vi.doMock('../auth/OrgContext', () => ({
      useOrg: () => ({
        loading: false,
        activeOrganizationId: null,
      }),
    }))

    const { AuthGate } = await import('./auth/AuthGate')
    const html = renderToStaticMarkup(createElement(AuthGate, null, createElement('div')))
    expect(html).toContain('auth-card')
    expect(html).toContain('auth-brand')
    expect(html).toContain('<svg')
    expect(html).toContain('FiBuFlow')
    expect(html).toContain('linearGradient')
    vi.doUnmock('../auth/AuthContext')
    vi.doUnmock('../auth/OrgContext')
  })

  it('shows the logo in the app shell (sidebar + mobile topbar)', () => {
    expect(appLayoutSource).toContain('Sidebar')
    expect(appLayoutSource).toContain('Topbar')
    expect(sidebarSource).toContain('FibuFlowLogo')
    expect(sidebarSource).toContain('brand-logo')
    expect(sidebarSource).toContain('FiBuFlow')
    expect(sidebarSource).not.toContain('brand-mark-glyph')
    expect(topbarSource).toContain('FibuFlowLogo')
    expect(topbarSource).toContain('topbar-brand')
    expect(topbarSource).toContain('FiBuFlow')
  })
})
