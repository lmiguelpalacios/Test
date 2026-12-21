/** @vitest-environment happy-dom */
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AccountingProvider } from '../accounting/AccountingContext'
import { AuthProvider } from '../auth/AuthContext'
import { OrgProvider } from '../auth/OrgContext'
import { UebenThemaVorschlagen } from '../components/ueben/UebenThemaVorschlagen'
import { DataBackendProvider } from '../persistence/DataBackendContext'
import {
  clearDemoTopicSuggestions,
  listDemoTopicSuggestions,
  setDemoTopicSuggestionStorage,
} from './localStore'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function createMemoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear() {
      map.clear()
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null
    },
    key(index: number) {
      return [...map.keys()][index] ?? null
    },
    removeItem(key: string) {
      map.delete(key)
    },
    setItem(key: string, value: string) {
      map.set(key, value)
    },
  }
}

function setNativeValue(
  element: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
  value: string,
) {
  const proto =
    element instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : element instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
  setter?.call(element, value)
  element.dispatchEvent(new Event('input', { bubbles: true }))
  element.dispatchEvent(new Event('change', { bubbles: true }))
}

function Providers({ children }: { children: ReturnType<typeof createElement> }) {
  return createElement(
    MemoryRouter,
    null,
    createElement(
      AuthProvider,
      null,
      createElement(
        OrgProvider,
        null,
        createElement(
          DataBackendProvider,
          null,
          createElement(AccountingProvider, null, children),
        ),
      ),
    ),
  )
}

async function mountPage() {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => {
    root.render(createElement(Providers, null, createElement(UebenThemaVorschlagen)))
  })
  await act(async () => {
    await Promise.resolve()
  })
  return {
    host,
    async setValue(selector: string, value: string) {
      const element = host.querySelector(selector)
      if (
        !(
          element instanceof HTMLInputElement ||
          element instanceof HTMLSelectElement ||
          element instanceof HTMLTextAreaElement
        )
      ) {
        throw new Error(`Feld fehlt: ${selector}`)
      }
      await act(async () => {
        setNativeValue(element, value)
      })
    },
    async submit() {
      const form = host.querySelector('form.topic-suggest-form')
      if (!(form instanceof HTMLFormElement)) throw new Error('Formular fehlt')
      await act(async () => {
        form.requestSubmit()
      })
      await act(async () => {
        await Promise.resolve()
      })
    },
    unmount() {
      root.unmount()
      host.remove()
    },
  }
}

describe('Themenvorschlag UI', () => {
  beforeEach(() => {
    setDemoTopicSuggestionStorage(createMemoryStorage())
    clearDemoTopicSuggestions()
  })

  afterEach(() => {
    clearDemoTopicSuggestions()
    setDemoTopicSuggestionStorage(null)
  })

  it('rendert das deutsche Formular statt des Platzhalters', () => {
    const html = renderToStaticMarkup(
      createElement(Providers, null, createElement(UebenThemaVorschlagen)),
    )
    expect(html).toContain('Bereich / Kategorie')
    expect(html).toContain('Titel des Themas')
    expect(html).toContain('Beschreibung / Wunsch')
    expect(html).toContain('Schwierigkeitsgrad (optional)')
    expect(html).toContain('Rückstellungen bilden und auflösen')
    expect(html).toContain('Buchungssätze')
    expect(html).toContain('Meine Vorschläge')
    expect(html).not.toContain('Vorschlagsweg vorbereitet')
    expect(html).toContain('Demo-Modus')
  })

  it('zeigt den Duplikat-Hinweis beim Tippen und speichert den Vorschlag lokal', async () => {
    const view = await mountPage()
    await view.setValue('input[name="title"]', 'Rückstellungen bilden und auflösen')
    expect(view.host.textContent).toContain(
      'Dazu gibt es bereits einen Lernzettel / Übungen:',
    )
    await view.setValue(
      'textarea[name="description"]',
      'Ich möchte Rückstellungen bilden und später wieder auflösen üben.',
    )
    await view.submit()
    expect(view.host.textContent).toContain('Vorschlag eingereicht')
    expect(view.host.textContent).toContain('Eingereicht')
    expect(view.host.textContent).toContain('Rückstellungen bilden und auflösen')
    expect(listDemoTopicSuggestions()).toHaveLength(1)
    view.unmount()
  })

  it('zeigt Validierungsfehler ohne Speichern', async () => {
    const view = await mountPage()
    await view.setValue('input[name="title"]', 'Abc')
    await view.setValue('textarea[name="description"]', 'zu kurz')
    await view.submit()
    expect(view.host.textContent).toMatch(/Titel braucht|Beschreibung braucht/)
    expect(listDemoTopicSuggestions()).toHaveLength(0)
    view.unmount()
  })
})
