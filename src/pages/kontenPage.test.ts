/** @vitest-environment happy-dom */
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { act } from 'react'
import { describe, expect, it } from 'vitest'
import { KontenAccountsPanel } from '../components/konten/KontenAccountsPanel'
import { chartOfAccounts } from '../data/chart-of-accounts'
import kontenPageSource from './KontenPage.tsx?raw'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function setNativeValue(element: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(element, value)
  element.dispatchEvent(new Event('input', { bubbles: true }))
  element.dispatchEvent(new Event('change', { bubbles: true }))
}

function renderMarkup() {
  return renderToStaticMarkup(
    createElement(MemoryRouter, null, createElement(KontenAccountsPanel)),
  )
}

async function mountPanel() {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => {
    root.render(createElement(MemoryRouter, null, createElement(KontenAccountsPanel)))
  })
  return {
    host,
    async setSearch(value: string) {
      const element = host.querySelector('input[type="search"]')
      if (!(element instanceof HTMLInputElement)) {
        throw new Error('Suchfeld fehlt')
      }
      await act(async () => {
        setNativeValue(element, value)
      })
    },
    unmount() {
      root.unmount()
      host.remove()
    },
  }
}

describe('Konten-Tabelle', () => {
  it('ersetzt die Saldo-Karten durch eine zugängliche Tabelle', () => {
    const html = renderMarkup()
    expect(kontenPageSource).toContain('KontenAccountsPanel')
    expect(kontenPageSource).not.toContain('ChartOfAccountsPanel')
    expect(kontenPageSource).not.toContain('Salden')
    expect(html).toContain('<table')
    expect(html).toContain('<thead>')
    expect(html).toContain('<tbody>')
    expect(html).toContain('scope="col"')
    expect(html).toContain('Konto-Nr.')
    expect(html).toContain('Kontobezeichnung')
    expect(html).toContain('Kategorie')
    expect(html).toContain('Zugang / Mehrung')
    expect(html).toContain('Hinweis')
    expect(html).toContain('T-Konto')
    expect(html).toContain('Guthaben bei Kreditinstituten (Bank)')
    expect(html).toContain('href="/berichte/kontenblatt/280"')
    expect(html).not.toContain('konten-card')
    expect(html).not.toContain('Saldo 0,00')
    expect(html).not.toContain('Saldo ')
    expect(html).toContain(`${chartOfAccounts.length} Konten`)
  })

  it('zeigt Kategoriefilter und die Zugangsseite statt Bestand', () => {
    const html = renderMarkup()
    expect(html).toContain('Alle')
    expect(html).toContain('Aktivkonten')
    expect(html).toContain('Passivkonten')
    expect(html).toContain('Aufwandskonten')
    expect(html).toContain('Ertragskonten')
    expect(html).toContain('Abschlusskonten')
    expect(html).toContain('Aktivkonto')
    expect(html).toContain('Abschlusskonto')
    expect(html).toContain('>Soll<')
    expect(html).toContain('>Haben<')
  })

  it('filtert per Suche und Kontenklasse und zeigt den Leerzustand', async () => {
    const view = await mountPanel()
    try {
      expect(view.host.querySelectorAll('tbody tr')).toHaveLength(chartOfAccounts.length)

      await view.setSearch('280')
      const searchedRows = [...view.host.querySelectorAll('tbody tr')]
      expect(searchedRows.length).toBeGreaterThan(0)
      expect(searchedRows.length).toBeLessThan(chartOfAccounts.length)
      expect(view.host.textContent).toContain('Guthaben bei Kreditinstituten (Bank)')
      expect(view.host.textContent).not.toContain('Kasse')

      await view.setSearch('')
      const aktivButton = [...view.host.querySelectorAll('button')].find(
        (button) => button.textContent === 'Aktivkonten',
      )
      expect(aktivButton).toBeTruthy()
      await act(async () => {
        aktivButton!.click()
      })
      const aktivRows = [...view.host.querySelectorAll('tbody tr')]
      const aktivPills = [...view.host.querySelectorAll('.konten-category-pill')].map(
        (pill) => pill.textContent,
      )
      expect(aktivRows.length).toBeGreaterThan(0)
      expect(aktivRows.length).toBeLessThan(chartOfAccounts.length)
      expect(aktivPills.length).toBe(aktivRows.length)
      expect(aktivPills.every((label) => label === 'Aktivkonto')).toBe(true)

      const abschlussButton = [...view.host.querySelectorAll('button')].find(
        (button) => button.textContent === 'Abschlusskonten',
      )
      await act(async () => {
        abschlussButton!.click()
      })
      expect(view.host.querySelectorAll('tbody tr')).toHaveLength(4)
      expect(view.host.textContent).toContain('Schlussbilanz')
      expect(view.host.textContent).toContain('Abschlusskonto')

      const passivButton = [...view.host.querySelectorAll('button')].find(
        (button) => button.textContent === 'Passivkonten',
      )
      await act(async () => {
        passivButton!.click()
      })
      await view.setSearch('')
      const passivNumbers = [...view.host.querySelectorAll('.account-number-pill')].map(
        (el) => el.textContent,
      )
      expect(passivNumbers).not.toContain('802')
      expect(passivNumbers).not.toContain('801')
      expect(passivNumbers).not.toContain('800')
      expect(passivNumbers).not.toContain('80')
      expect(view.host.textContent).not.toContain('G+V')

      const alleButton = [...view.host.querySelectorAll('button')].find(
        (button) => button.textContent === 'Alle',
      )
      await act(async () => {
        alleButton!.click()
      })
      await view.setSearch('280')
      expect(view.host.textContent).toContain('1 Konto')

      await view.setSearch('xyz-kein-konto')
      expect(view.host.querySelector('table')).toBeNull()
      expect(view.host.textContent).toContain('Keine Konten für diese Suche.')
      expect(view.host.textContent).not.toContain('Saldo')
    } finally {
      view.unmount()
    }
  })
})
