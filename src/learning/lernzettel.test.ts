import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import appSource from '../App.tsx?raw'
import { LernzettelOverview } from '../components/lernen/LernzettelOverview'
import { LernzettelSheet } from '../components/lernen/LernzettelSheet'
import { EXERCISE_THEMES } from './catalog'
import {
  LERNZETTEL,
  exampleIsBalanced,
  getLernzettel,
  isLernzettelId,
  unknownLernzettelAccounts,
} from './lernzettel'
import { LERNEN_PRESERVED_PATHS } from './uebenHub'

const REQUIRED_IDS = [
  'inventur-bilanz',
  'bestandskonten',
  'erfolgskonten',
  'buchungssaetze-belege',
  'umsatzsteuer-vorsteuer',
  'skonto-preisnachlaesse',
  'abschreibung-rueckstellung',
  'kontenabschluss',
  'bwl-kennzahlen',
]

function render(node: ReturnType<typeof createElement>) {
  return renderToStaticMarkup(createElement(MemoryRouter, null, node))
}

describe('Lernzettel-Sammlung', () => {
  it('deckt die geforderten Buchhaltungsthemen ab', () => {
    expect(LERNZETTEL.map((sheet) => sheet.id)).toEqual(REQUIRED_IDS)
    expect(new Set(LERNZETTEL.map((sheet) => sheet.id)).size).toBe(LERNZETTEL.length)
  })

  it('kollidiert nicht mit den bestehenden Kursthemen-IDs', () => {
    const themeIds = new Set(EXERCISE_THEMES.map((theme) => theme.id))
    for (const sheet of LERNZETTEL) {
      expect(themeIds.has(sheet.id), sheet.id).toBe(false)
      expect(isLernzettelId(sheet.id)).toBe(true)
      expect(getLernzettel(sheet.id)?.title).toBe(sheet.title)
    }
    expect(getLernzettel('grundlagen')).toBeUndefined()
  })

  it('hält Merksatz, Schema, Beispiel, Stolperfallen und Übungspfad bereit', () => {
    for (const sheet of LERNZETTEL) {
      expect(sheet.merksatz.length).toBeGreaterThan(40)
      expect(sheet.rules.length).toBeGreaterThanOrEqual(2)
      expect(sheet.example.lines.length).toBeGreaterThanOrEqual(2)
      expect(sheet.pitfalls.length).toBeGreaterThanOrEqual(2)
      expect(sheet.practicePath.startsWith('/ueben')).toBe(true)
      expect(exampleIsBalanced(sheet), sheet.id).toBe(true)
      expect(unknownLernzettelAccounts(sheet), sheet.id).toEqual([])
    }
  })

  it('nutzt die Schulkonten 260, 480, 240, 280 und 44 wo das Thema sie braucht', () => {
    const ust = getLernzettel('umsatzsteuer-vorsteuer')!
    expect(ust.accountNumbers).toEqual(expect.arrayContaining(['260', '480']))
    expect(ust.example.lines.some((line) => line.accountNumber === '480')).toBe(true)

    const buchung = getLernzettel('buchungssaetze-belege')!
    expect(buchung.example.lines.map((line) => line.accountNumber)).toEqual(
      expect.arrayContaining(['608', '260', '44']),
    )

    const skonto = getLernzettel('skonto-preisnachlaesse')!
    expect(skonto.example.lines.map((line) => line.accountNumber)).toEqual(
      expect.arrayContaining(['44', '280', '6003', '260']),
    )
  })

  it('rendert die Sammlung und einen Lernzettel mit CTA nach /ueben', () => {
    const overview = render(createElement(LernzettelOverview))
    expect(overview).toContain('Inventur und Bilanz')
    expect(overview).toContain('href="/lernen/inventur-bilanz"')
    expect(overview).toContain('BWL-Kennzahlen')

    const sheet = getLernzettel('umsatzsteuer-vorsteuer')!
    const html = render(createElement(LernzettelSheet, { sheet }))
    expect(html).toContain('Kernaussage / Merksatz')
    expect(html).toContain('Regeln und Buchungsschema')
    expect(html).toContain('Konkretes Beispiel')
    expect(html).toContain('Typische Stolperfallen')
    expect(html).toContain('260 Vorsteuer')
    expect(html).toContain('480 Umsatzsteuer')
    expect(html).toContain('href="/ueben/themen/umsatzsteuer?ust=mit"')
  })

  it('bewahrt die bestehenden Lernen-Routen in App.tsx', () => {
    const app = appSource
    expect(app).toContain('path="lernen"')
    expect(app).toContain('path="lernen/:topicId"')
    expect(app).toContain('path="lernen/:topicId/:unitId"')
    expect(LERNEN_PRESERVED_PATHS).toEqual([
      '/lernen',
      '/lernen/:topicId',
      '/lernen/:topicId/:unitId',
    ])
  })
})
