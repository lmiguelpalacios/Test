/** @vitest-environment happy-dom */
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { act } from 'react'
import { describe, expect, it } from 'vitest'
import { searchLernen } from '../../learning/search'
import { LiveSearch } from './LiveSearch'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function setNativeValue(element: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(element, value)
  element.dispatchEvent(new Event('input', { bubbles: true }))
  element.dispatchEvent(new Event('change', { bubbles: true }))
}

async function mountSearch() {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => {
    root.render(
      createElement(
        MemoryRouter,
        null,
        createElement(LiveSearch, {
          label: 'Lernzettel durchsuchen',
          placeholder: 'Stichwort',
          hitsForQuery: (query: string) => searchLernen(query),
        }),
      ),
    )
  })
  const input = host.querySelector('input[role="combobox"]')
  if (!(input instanceof HTMLInputElement)) throw new Error('Combobox fehlt')
  return {
    host,
    input,
    async type(value: string) {
      await act(async () => {
        setNativeValue(input, value)
      })
    },
    async key(key: string) {
      await act(async () => {
        input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      })
    },
    unmount() {
      root.unmount()
      host.remove()
    },
  }
}

describe('Live-Suche', () => {
  it('zeigt Combobox, Liste und Treffer inklusive BCG und bleibt per Tastatur bedienbar', async () => {
    const view = await mountSearch()
    try {
      expect(view.input.getAttribute('aria-autocomplete')).toBe('list')
      expect(view.input.getAttribute('aria-expanded')).toBe('false')

      await view.type('BCG')
      expect(view.input.getAttribute('aria-expanded')).toBe('true')
      const list = view.host.querySelector('[role="listbox"]')
      expect(list).toBeTruthy()
      const options = [...view.host.querySelectorAll('[role="option"]')]
      expect(options.length).toBeGreaterThan(0)
      expect(view.host.textContent).toMatch(/BCG|Produkt- und Preispolitik/)
      expect(view.host.querySelector('.learn-search-badge')).toBeTruthy()

      await view.key('ArrowDown')
      const selected = view.host.querySelector('[aria-selected="true"]')
      expect(selected).toBeTruthy()
      expect(selected?.textContent).toMatch(/Produkt- und Preispolitik|BCG/)

      await view.key('Escape')
      expect(view.input.getAttribute('aria-expanded')).toBe('false')

      await view.type('BCG')
      const clear = view.host.querySelector('.learn-search-clear')
      expect(clear).toBeTruthy()
      await act(async () => {
        ;(clear as HTMLButtonElement).click()
      })
      expect(view.input.value).toBe('')
    } finally {
      view.unmount()
    }
  })
})
