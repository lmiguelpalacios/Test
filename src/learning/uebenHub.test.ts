import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import appSource from '../App.tsx?raw'
import themePageSource from '../components/ueben/UebenThemePage.tsx?raw'
import { UebenHubGrid } from '../components/ueben/UebenHub'
import { createEmptyLearningState } from '../data/learning-tasks'
import {
  BESCHAFFUNG_MARKETING_THEME_IDS,
  ABITUR_THEME_IDS,
  EXERCISE_THEMES,
  INV_FIN_THEME_IDS,
  KLR_THEME_IDS,
} from './catalog'
import {
  UEBEN_ABITUR_PATH,
  UEBEN_ABSCHLUSS_PATH,
  UEBEN_BESCHAFFUNG_MARKETING_PATH,
  UEBEN_BUCHUNGSSAETZE_PATH,
  UEBEN_HUB_CATEGORIES,
  UEBEN_INVESTITION_FINANZIERUNG_PATH,
  UEBEN_KENNZAHLEN_PATH,
  UEBEN_KLR_PATH,
  UEBEN_PRESERVED_PATHS,
  UEBEN_THEMA_VORSCHLAGEN_PATH,
  abiturHubCounts,
  abschlussHubCounts,
  beschaffungMarketingHubCounts,
  categoryByPath,
  hubCategoriesWithProgress,
  invFinHubCounts,
  kennzahlenHubCounts,
  klrHubCounts,
  listAbschlussPracticeTasks,
  listAbiturPracticeTasks,
  listBeschaffungMarketingPracticeTasks,
  listInvFinPracticeTasks,
  listKlrPracticeTasks,
  practiceProgressTarget,
  practiceTaskPath,
} from './uebenHub'

describe('Üben-Kategorie-Hub', () => {
  it('führt die Übungsbereiche inkl. KLR, Investition & Finanzierung sowie Beschaffung & Marketing mit stabilen Pfaden', () => {
    expect(UEBEN_HUB_CATEGORIES.map((category) => category.path)).toEqual([
      UEBEN_BUCHUNGSSAETZE_PATH,
      UEBEN_ABSCHLUSS_PATH,
      UEBEN_KENNZAHLEN_PATH,
      UEBEN_KLR_PATH,
      UEBEN_INVESTITION_FINANZIERUNG_PATH,
      UEBEN_BESCHAFFUNG_MARKETING_PATH,
      UEBEN_ABITUR_PATH,
      UEBEN_THEMA_VORSCHLAGEN_PATH,
    ])
    expect(categoryByPath('/ueben/buchungssaetze')?.title).toBe('Buchungssätze')
    expect(categoryByPath('/ueben/abschluss')?.status).toBe('ready')
    expect(categoryByPath('/ueben/kennzahlen')?.status).toBe('ready')
    expect(categoryByPath('/ueben/klr')?.status).toBe('ready')
    expect(categoryByPath('/ueben/klr')?.title).toMatch(/Kosten- und Leistungsrechnung/)
    expect(categoryByPath('/ueben/investition-finanzierung')?.status).toBe('ready')
    expect(categoryByPath('/ueben/investition-finanzierung')?.title).toMatch(
      /Investition & Finanzierung/,
    )
    expect(categoryByPath('/ueben/beschaffung-marketing')?.status).toBe('ready')
    expect(categoryByPath('/ueben/beschaffung-marketing')?.title).toMatch(
      /Beschaffung & Marketing/,
    )
    expect(categoryByPath('/ueben/abitur')?.status).toBe('ready')
    expect(categoryByPath('/ueben/abitur')?.title).toMatch(/Original-Abituraufgaben/)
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
    expect(html).toContain('Kosten- und Leistungsrechnung')
    expect(html).toContain('Investition &amp; Finanzierung')
    expect(html).toContain('Beschaffung &amp; Marketing')
    expect(html).toContain('Original-Abituraufgaben (BWL BW)')
    expect(html).toContain('Thema vorschlagen')
    expect(html).toContain('href="/ueben/buchungssaetze"')
    expect(html).toContain('href="/ueben/abschluss"')
    expect(html).toContain('href="/ueben/kennzahlen"')
    expect(html).toContain('href="/ueben/klr"')
    expect(html).toContain('href="/ueben/investition-finanzierung"')
    expect(html).toContain('href="/ueben/beschaffung-marketing"')
    expect(html).toContain('href="/ueben/abitur"')
    expect(html).toContain('href="/ueben/thema-vorschlagen"')
    expect(html).not.toContain('href="/ueben/themen/grundlagen"')
  })

  it('zeigt auf den Hub-Kacheln die echten Abschluss-, Kennzahlen-, KLR-, Inv/Fin- und Beschaffung/Marketing-Stände', () => {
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
    expect(html).toContain(`0/${klrHubCounts(learning).total} abgeschlossen`)
    expect(html).toContain(`0/${invFinHubCounts(learning).total} abgeschlossen`)
    expect(html).toContain(`0/${beschaffungMarketingHubCounts(learning).total} abgeschlossen`)
    expect(html).toContain(`0/${abiturHubCounts(learning).total} abgeschlossen`)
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

  it('listet KLR-Aufgaben über die erhaltenen Themen-URLs', () => {
    const tasks = listKlrPracticeTasks()
    expect(klrHubCounts(createEmptyLearningState()).themeCount).toBe(KLR_THEME_IDS.length)
    expect(tasks.length).toBeGreaterThanOrEqual(KLR_THEME_IDS.length * 5)
    for (const themeId of KLR_THEME_IDS) {
      expect(tasks.some((task) => task.themeId === themeId), themeId).toBe(true)
    }
    for (const task of tasks) {
      expect(practiceTaskPath(task)).toBe(`/ueben/themen/${task.themeId}/${task.id}`)
    }
  })

  it('listet Investition- & Finanzierungsaufgaben über die erhaltenen Themen-URLs', () => {
    const tasks = listInvFinPracticeTasks()
    expect(invFinHubCounts(createEmptyLearningState()).themeCount).toBe(INV_FIN_THEME_IDS.length)
    expect(tasks.length).toBeGreaterThanOrEqual(INV_FIN_THEME_IDS.length * 5)
    for (const themeId of INV_FIN_THEME_IDS) {
      expect(tasks.some((task) => task.themeId === themeId), themeId).toBe(true)
    }
    for (const task of tasks) {
      expect(practiceTaskPath(task)).toBe(`/ueben/themen/${task.themeId}/${task.id}`)
    }
  })

  it('listet Beschaffungs- & Marketingaufgaben über die erhaltenen Themen-URLs', () => {
    const tasks = listBeschaffungMarketingPracticeTasks()
    expect(beschaffungMarketingHubCounts(createEmptyLearningState()).themeCount).toBe(
      BESCHAFFUNG_MARKETING_THEME_IDS.length,
    )
    expect(tasks.length).toBeGreaterThanOrEqual(BESCHAFFUNG_MARKETING_THEME_IDS.length * 5)
    for (const themeId of BESCHAFFUNG_MARKETING_THEME_IDS) {
      expect(tasks.some((task) => task.themeId === themeId), themeId).toBe(true)
    }
    for (const task of tasks) {
      expect(practiceTaskPath(task)).toBe(`/ueben/themen/${task.themeId}/${task.id}`)
    }
  })

  it('listet Original-Abituraufgaben über die erhaltenen Themen-URLs', () => {
    const tasks = listAbiturPracticeTasks()
    expect(abiturHubCounts(createEmptyLearningState()).themeCount).toBe(ABITUR_THEME_IDS.length)
    expect(tasks.length).toBeGreaterThanOrEqual(18)
    expect(tasks.length).toBeLessThanOrEqual(22)
    for (const themeId of ABITUR_THEME_IDS) {
      expect(tasks.some((task) => task.themeId === themeId), themeId).toBe(true)
    }
    for (const task of tasks) {
      expect(practiceTaskPath(task)).toBe(`/ueben/themen/${task.themeId}/${task.id}`)
    }
    expect(practiceProgressTarget('ex-abi-01a').path).toBe(
      '/ueben/themen/abitur-bwl-bw/ex-abi-01a',
    )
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
    expect(app).toContain('path="klr"')
    expect(app).toContain('path="investition-finanzierung"')
    expect(app).toContain('path="beschaffung-marketing"')
    expect(app).toContain('path="abitur"')
    expect(app).toContain('path="thema-vorschlagen"')
    expect(app).toContain('path="schule"')
  })

  it('führt KLR-Themenseiten zurück in die KLR-Übersicht ohne USt-Filter', () => {
    expect(themePageSource).toContain('Zur KLR-Übersicht')
    expect(themePageSource).toContain('UEBEN_KLR_PATH')
    expect(themePageSource).toContain("isKlr ? 'alle' : vatMode")
  })
})
