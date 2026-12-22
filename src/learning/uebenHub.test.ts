import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import appSource from '../App.tsx?raw'
import { UebenHubGrid } from '../components/ueben/UebenHub'
import { createEmptyLearningState } from '../data/learning-tasks'
import { EXERCISE_THEMES } from './catalog'
import {
  UEBEN_ABSCHLUSS_PATH,
  UEBEN_BUCHUNGSSAETZE_PATH,
  UEBEN_HUB_CATEGORIES,
  UEBEN_KENNZAHLEN_PATH,
  UEBEN_PRESERVED_PATHS,
  UEBEN_THEMA_VORSCHLAGEN_PATH,
  abschlussHubCounts,
  categoryByPath,
  hubCategoriesWithProgress,
  kennzahlenHubCounts,
  listAbschlussPracticeTasks,
  practiceTaskPath,
} from './uebenHub'

describe('Üben-Kategorie-Hub', () => {
  it('führt die vier Übungsbereiche mit stabilen Pfaden', () => {
    expect(UEBEN_HUB_CATEGORIES.map((category) => category.path)).toEqual([
      UEBEN_BUCHUNGSSAETZE_PATH,
      UEBEN_ABSCHLUSS_PATH,
      UEBEN_KENNZAHLEN_PATH,
      UEBEN_THEMA_VORSCHLAGEN_PATH,
    ])
    expect(categoryByPath('/ueben/buchungssaetze')?.title).toBe('Buchungssätze')
    expect(categoryByPath('/ueben/abschluss')?.status).toBe('ready')
    expect(categoryByPath('/ueben/kennzahlen')?.status).toBe('ready')
    expect(categoryByPath('/ueben/thema-vorschlagen')?.status).toBe('ready')
    expect(categoryByPath('/ueben/thema-vorschlagen')?.statusLabel).toBe(
      'Vorschläge möglich',
    )
  })

  it('rendert die Hub-Kacheln mit den Kategorie-URLs', () => {
    const html = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(UebenHubGrid)),
    )
    expect(html).toContain('Buchungssätze')
    expect(html).toContain('Kontenabschluss, GuV &amp; Bilanz')
    expect(html).toContain('BWL-Kennzahlen')
    expect(html).toContain('Thema vorschlagen')
    expect(html).toContain('href="/ueben/buchungssaetze"')
    expect(html).toContain('href="/ueben/abschluss"')
    expect(html).toContain('href="/ueben/kennzahlen"')
    expect(html).toContain('href="/ueben/thema-vorschlagen"')
    expect(html).not.toContain('href="/ueben/themen/grundlagen"')
  })

  it('zeigt auf den Hub-Kacheln die echten Abschluss- und Kennzahlenstände', () => {
    const learning = createEmptyLearningState()
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        null,
        createElement(UebenHubGrid, { categories: hubCategoriesWithProgress(learning) }),
      ),
    )
    expect(html).toContain(`0/${abschlussHubCounts(learning).total} abgeschlossen`)
    expect(html).toContain(`0/${kennzahlenHubCounts(learning).total} abgeschlossen`)
  })

  it('sammelt vorhandene Abschlussaufgaben und behält ihre Katalog-URLs', () => {
    const tasks = listAbschlussPracticeTasks()
    expect(tasks.length).toBeGreaterThan(0)
    expect(tasks.some((task) => task.id === 'lt-13')).toBe(true)
    expect(tasks.some((task) => task.id === 'lt-14')).toBe(true)
    expect(tasks.some((task) => task.id === 'lt-15')).toBe(true)
    for (const task of tasks) {
      expect(practiceTaskPath(task)).toBe(`/ueben/themen/${task.themeId}/${task.id}`)
    }
  })

  it('lässt Buchungsthemen und Generator-Route unangetastet', () => {
    expect(EXERCISE_THEMES.length).toBeGreaterThanOrEqual(11)
    expect(EXERCISE_THEMES.map((theme) => `/ueben/themen/${theme.id}`)).toContain(
      '/ueben/themen/grundlagen',
    )
    expect(UEBEN_PRESERVED_PATHS).toEqual([
      '/ueben',
      '/ueben/generator',
      '/ueben/themen/:themeId',
      '/ueben/themen/:themeId/:taskId',
      '/ueben/aufgaben/:taskId',
    ])
  })

  it('bewahrt bestehende Übungs-URLs in App.tsx und ergänzt die Hub-Routen', () => {
    const app = appSource
    expect(app).toContain('path="ueben"')
    expect(app).toContain('path="generator"')
    expect(app).toContain('path="themen/:themeId"')
    expect(app).toContain('path="themen/:themeId/:taskId"')
    expect(app).toContain('path="aufgaben/:taskId"')
    expect(app).toContain('path="buchungssaetze"')
    expect(app).toContain('path="abschluss"')
    expect(app).toContain('path="abschluss/:taskId"')
    expect(app).toContain('path="kennzahlen"')
    expect(app).toContain('path="kennzahlen/:taskId"')
    expect(app).toContain('path="thema-vorschlagen"')
    expect(app).toContain('path="schule"')
  })
})
