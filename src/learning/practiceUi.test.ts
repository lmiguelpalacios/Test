/** @vitest-environment happy-dom */
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { act } from 'react'
import { describe, expect, it } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function setNativeValue(element: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto =
    element instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
  setter?.call(element, value)
  element.dispatchEvent(new Event('input', { bubbles: true }))
  element.dispatchEvent(new Event('change', { bubbles: true }))
}
import { AbschlussExerciseForm } from '../components/ueben/AbschlussExerciseForm'
import { KennzahlenExerciseForm } from '../components/ueben/KennzahlenExerciseForm'
import { UebenHubGrid } from '../components/ueben/UebenHub'
import { createEmptyLearningState } from '../data/learning-tasks'
import { ABSCHLUSS_EXERCISES, getAbschlussExercise } from './abschlussExercises'
import { KENNZAHLEN_EXERCISES, getKennzahlenExercise } from './kennzahlenExercises'
import {
  abschlussHubCounts,
  hubCategoriesWithProgress,
  kennzahlenHubCounts,
  practiceProgressTarget,
} from './uebenHub'

function renderMarkup(node: ReturnType<typeof createElement>) {
  return renderToStaticMarkup(createElement(MemoryRouter, null, node))
}

async function mount(node: ReturnType<typeof createElement>) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => {
    root.render(node)
  })
  return {
    host,
    async click(selector: string) {
      const element = host.querySelector(selector)
      if (!(element instanceof HTMLElement)) {
        throw new Error(`Element fehlt: ${selector}`)
      }
      await act(async () => {
        element.click()
      })
    },
    async setValue(selector: string, value: string) {
      const element = host.querySelector(selector)
      if (!(element instanceof HTMLInputElement || element instanceof HTMLSelectElement)) {
        throw new Error(`Feld fehlt: ${selector}`)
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

describe('Übungs-UI Abschluss und Kennzahlen', () => {
  it('zeigt Hub-Karten mit echten Aufgabenzahlen', () => {
    const learning = createEmptyLearningState()
    const html = renderMarkup(
      createElement(UebenHubGrid, { categories: hubCategoriesWithProgress(learning) }),
    )
    const abschluss = abschlussHubCounts(learning)
    const kennzahlen = kennzahlenHubCounts(learning)
    expect(abschluss.total).toBeGreaterThanOrEqual(10)
    expect(kennzahlen.total).toBe(KENNZAHLEN_EXERCISES.length)
    expect(html).toContain(`0/${abschluss.total} abgeschlossen`)
    expect(html).toContain(`0/${kennzahlen.total} abgeschlossen`)
    expect(html).toContain('href="/ueben/abschluss"')
    expect(html).toContain('href="/ueben/kennzahlen"')
    expect(html).toContain('href="/ueben/klr"')
    expect(html).toContain('href="/ueben/investition-finanzierung"')
    expect(html).toContain('href="/ueben/beschaffung-marketing"')
    expect(html).toContain('href="/ueben/abitur"')
  })

  it('zählt abgeschlossene Abschluss- und Kennzahlenaufgaben', () => {
    const learning = {
      progress: [
        { taskId: 'ab-01', attempts: 1, bestScore: 4, completed: true },
        { taskId: 'kz-01', attempts: 1, bestScore: 4, completed: true },
      ],
      totalPoints: 8,
    }
    expect(abschlussHubCounts(learning).completed).toBe(1)
    expect(kennzahlenHubCounts(learning).completed).toBe(1)
    expect(practiceProgressTarget('ab-01').path).toBe('/ueben/abschluss/ab-01')
    expect(practiceProgressTarget('kz-02').path).toBe('/ueben/kennzahlen/kz-02')
  })

  it('rendert eine Abschlussaufgabe mit Prüfen und Erklärungspfad', () => {
    const task = getAbschlussExercise('ab-09')!
    const html = renderMarkup(createElement(AbschlussExerciseForm, { task }))
    expect(html).toContain('087')
    expect(html).toContain('Anlagevermögen')
    expect(html).toContain('Prüfen')
    expect(ABSCHLUSS_EXERCISES.length).toBeGreaterThanOrEqual(10)
  })

  it('lässt GuV-Beträge zeichenweise eintippen', async () => {
    const task = getAbschlussExercise('ab-06')!
    const view = await mount(createElement(AbschlussExerciseForm, { task }))
    const field = view.host.querySelector('input[aria-label="Summe Erträge"]')
    if (!(field instanceof HTMLInputElement)) throw new Error('Summenfeld fehlt')
    await act(async () => {
      field.focus()
    })
    let typed = ''
    for (const char of '20.500,00') {
      typed += char
      await act(async () => {
        setNativeValue(field, typed)
      })
    }
    expect(field.value).toBe('20.500,00')
    await act(async () => {
      field.blur()
    })
    expect(field.value).toBe('20500,00')
    view.unmount()
  })

  it('prüft eine Bilanz-Zuordnung interaktiv', async () => {
    const task = getAbschlussExercise('ab-09')!
    if (task.kind !== 'classify') throw new Error('classify')
    const view = await mount(createElement(AbschlussExerciseForm, { task }))
    for (const position of task.positions) {
      await view.setValue(`select[aria-label="Gruppe ${position.accountNumber}"]`, position.bucket)
    }
    await view.click('button.btn-primary')
    expect(view.host.textContent).toContain('Richtig')
    expect(view.host.textContent).toContain('Aktiva')
    expect(view.host.textContent).toContain('Erklärung')
    view.unmount()
  })

  it('prüft eine Kennzahlenaufgabe interaktiv mit Komma-Eingabe', async () => {
    const task = getKennzahlenExercise('kz-01')!
    const view = await mount(createElement(KennzahlenExerciseForm, { task }))
    await view.click('button.btn-primary')
    expect(view.host.textContent).toContain('Formel')
    expect(view.host.textContent).toContain('Musterlösung anzeigen')
    expect(view.host.textContent).not.toContain('55.000,00 / 100.000,00')

    const formula = view.host.querySelector(
      `input[name="formula-${task.id}"][type="radio"]`,
    )
    const radios = [...view.host.querySelectorAll(`input[name="formula-${task.id}"]`)]
    const correctFormula = radios.find((input) => {
      const label = input.parentElement?.textContent ?? ''
      return label.includes('Eigenkapitalquote')
    })
    expect(correctFormula).toBeTruthy()
    await act(async () => {
      ;(correctFormula as HTMLInputElement).click()
    })

    await view.setValue('input[aria-label="Kennzahl in Prozent"]', '55,0')

    const interpretation = [...view.host.querySelectorAll(`input[name="interpretation-${task.id}"]`)].find(
      (input) => (input.parentElement?.textContent ?? '').includes('Solide'),
    )
    await act(async () => {
      ;(interpretation as HTMLInputElement).click()
    })

    await view.click('button.btn-primary')
    expect(view.host.textContent).toContain('Richtig')
    expect(view.host.textContent).toContain('Erklärung')
    expect(view.host.textContent).toContain('55,0')
    expect(formula).toBeTruthy()
    view.unmount()
  })

  it('zeigt bei falschem Abschluss keine fertige Musterlösung sofort', async () => {
    const task = getAbschlussExercise('ab-01')!
    const view = await mount(createElement(AbschlussExerciseForm, { task }))
    await view.click('button.btn-primary')
    expect(view.host.textContent).toContain('Hinweis')
    expect(view.host.textContent).toContain('Musterlösung anzeigen')
    expect(view.host.textContent).not.toMatch(/801 an 280/)
    view.unmount()
  })

  it('nimmt auch die Punktschreibweise in der Kennzahlenmaske an', async () => {
    const task = getKennzahlenExercise('kz-01')!
    const view = await mount(createElement(KennzahlenExerciseForm, { task }))
    const correctFormula = [...view.host.querySelectorAll(`input[name="formula-${task.id}"]`)].find(
      (input) => (input.parentElement?.textContent ?? '').includes('Eigenkapitalquote'),
    )
    await act(async () => {
      ;(correctFormula as HTMLInputElement).click()
    })
    await view.setValue('input[aria-label="Kennzahl in Prozent"]', '55.0')
    const interpretation = [...view.host.querySelectorAll(`input[name="interpretation-${task.id}"]`)].find(
      (input) => (input.parentElement?.textContent ?? '').includes('Solide'),
    )
    await act(async () => {
      ;(interpretation as HTMLInputElement).click()
    })
    await view.click('button.btn-primary')
    expect(view.host.textContent).toContain('Richtig')
    view.unmount()
  })
})
