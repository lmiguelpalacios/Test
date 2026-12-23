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
  bookingEntryIsBalanced,
  exampleBookingLines,
  exampleIsBalanced,
  getLernzettel,
  isBookingRule,
  isFormulaRule,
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
  'degressive-afa-gwg',
  'vorratsbewertung-verfahren',
  'forderungs-wertberichtigung',
  'fremdwaehrung-bewertung',
  'gob-bewertungsprinzipien',
  'gewinnverwendung-ag',
  'jahresabschlussanalyse',
  'klr-grundlagen',
  'klr-abgrenzung',
  'klr-kostenanalyse',
  'klr-kostenarten-stellen',
  'klr-vollkosten',
  'klr-deckungsbeitrag',
  'inv-statisch',
  'inv-kapitalwert',
  'fin-darlehen',
  'fin-leasing-innen',
  'ag-grundlagen-selbstfinanzierung',
  'ag-kapitalerhoehung',
  'beschaffung-strategien',
  'beschaffung-instrumente-lager',
  'marketing-marktforschung',
  'marketing-produkt-preis',
  'marketing-distribution-kommunikation',
]

const SHARED_THEME_LERNZETTEL_IDS = new Set([
  'klr-grundlagen',
  'klr-abgrenzung',
  'klr-kostenanalyse',
  'klr-kostenarten-stellen',
  'klr-vollkosten',
  'klr-deckungsbeitrag',
  'inv-statisch',
  'inv-kapitalwert',
  'fin-darlehen',
  'fin-leasing-innen',
  'ag-grundlagen-selbstfinanzierung',
  'ag-kapitalerhoehung',
  'beschaffung-strategien',
  'beschaffung-instrumente-lager',
  'marketing-marktforschung',
  'marketing-produkt-preis',
  'marketing-distribution-kommunikation',
])

function render(node: ReturnType<typeof createElement>) {
  return renderToStaticMarkup(createElement(MemoryRouter, null, node))
}

describe('Lernzettel-Sammlung', () => {
  it('deckt die geforderten Buchhaltungsthemen ab', () => {
    expect(LERNZETTEL.map((sheet) => sheet.id)).toEqual(REQUIRED_IDS)
    expect(new Set(LERNZETTEL.map((sheet) => sheet.id)).size).toBe(LERNZETTEL.length)
  })

  it('kollidiert nicht mit den bestehenden Kursthemen-IDs (außer bewusste Themen-Paare)', () => {
    const themeIds = new Set(EXERCISE_THEMES.map((theme) => theme.id))
    for (const sheet of LERNZETTEL) {
      if (SHARED_THEME_LERNZETTEL_IDS.has(sheet.id)) {
        expect(themeIds.has(sheet.id), sheet.id).toBe(true)
        expect(sheet.practicePath).toBe(`/ueben/themen/${sheet.id}`)
      } else {
        expect(themeIds.has(sheet.id), sheet.id).toBe(false)
      }
      expect(isLernzettelId(sheet.id)).toBe(true)
      expect(getLernzettel(sheet.id)?.title).toBe(sheet.title)
    }
    expect(getLernzettel('grundlagen')).toBeUndefined()
  })

  it('hält Merksatz, Schema, Beispiel, Stolperfallen und Übungspfad bereit', () => {
    for (const sheet of LERNZETTEL) {
      expect(sheet.merksatz.length).toBeGreaterThan(40)
      expect(sheet.rules.length).toBeGreaterThanOrEqual(2)
      expect(exampleBookingLines(sheet).length).toBeGreaterThanOrEqual(2)
      expect(sheet.example.entries.length).toBeGreaterThanOrEqual(1)
      expect(sheet.pitfalls.length).toBeGreaterThanOrEqual(2)
      expect(sheet.practicePath.startsWith('/ueben')).toBe(true)
      expect(exampleIsBalanced(sheet), sheet.id).toBe(true)
      for (const entry of sheet.example.entries) {
        expect(bookingEntryIsBalanced(entry), `${sheet.id} entry`).toBe(true)
      }
      expect(unknownLernzettelAccounts(sheet), sheet.id).toEqual([])
    }
  })

  it('nutzt die Schulkonten 260, 480, 240, 280 und 44 wo das Thema sie braucht', () => {
    const ust = getLernzettel('umsatzsteuer-vorsteuer')!
    expect(ust.accountNumbers).toEqual(expect.arrayContaining(['260', '480']))
    expect(exampleBookingLines(ust).some((line) => line.accountNumber === '480')).toBe(true)

    const buchung = getLernzettel('buchungssaetze-belege')!
    expect(exampleBookingLines(buchung).map((line) => line.accountNumber)).toEqual(
      expect.arrayContaining(['608', '260', '44']),
    )

    const skonto = getLernzettel('skonto-preisnachlaesse')!
    expect(exampleBookingLines(skonto).map((line) => line.accountNumber)).toEqual(
      expect.arrayContaining(['44', '280', '6003', '260']),
    )
  })

  it('zeigt BWL-Kennzahlen als Formeln ohne Soll/Haben-Köpfe', () => {
    const sheet = getLernzettel('bwl-kennzahlen')!
    expect(sheet.rules.map((rule) => rule.title)).toEqual([
      'Eigenkapitalquote',
      'Fremdkapitalquote',
      'Verschuldungsgrad',
      'Deckungsgrad A (Anlagendeckung I)',
      'Deckungsgrad B (Anlagendeckung II)',
      'Liquidität 1. Grades',
      'Liquidität 2. Grades',
      'Liquidität 3. Grades',
      'Eigenkapitalrentabilität',
      'Gesamtkapitalrentabilität',
      'Umsatzrentabilität',
    ])
    expect(sheet.rules.every(isFormulaRule)).toBe(true)
    expect(sheet.rules.some(isBookingRule)).toBe(false)
    expect(sheet.upcoming).toBeUndefined()
    expect(sheet.practicePath).toBe('/ueben/kennzahlen')

    const html = render(createElement(LernzettelSheet, { sheet }))
    const rulesHtml = html.split('Konkretes Beispiel')[0] ?? html
    expect(html).toContain('Regeln und Formeln')
    expect(rulesHtml).toContain('Zähler')
    expect(rulesHtml).toContain('Nenner')
    expect(rulesHtml).toContain('Eigenkapitalquote = Eigenkapital / Gesamtkapital')
    expect(rulesHtml).toContain('Deckungsgrad B')
    expect(rulesHtml).toContain('Gesamtkapitalrentabilität')
    expect(rulesHtml).not.toContain('Nächster Schritt')
    expect(rulesHtml).not.toContain('>Soll<')
    expect(rulesHtml).not.toContain('>Haben<')
    expect(rulesHtml).not.toContain('soll-haben-tag')
    expect(html).not.toContain('Übungen folgen im nächsten Schritt')
  })

  it('zeigt den vollständigen Kontenabschluss mit drei ausgeglichenen Buchungen', () => {
    const sheet = getLernzettel('kontenabschluss')!
    expect(sheet.example.entries).toHaveLength(3)
    expect(sheet.example.entries.map((entry) => entry.lines.map((line) => line.accountNumber))).toEqual([
      ['501', '802'],
      ['802', '670'],
      ['802', '300'],
    ])
    for (const entry of sheet.example.entries) {
      expect(bookingEntryIsBalanced(entry)).toBe(true)
      for (const line of entry.lines) {
        expect(unknownLernzettelAccounts({ ...sheet, example: { prompt: '', entries: [entry] } })).toEqual(
          [],
        )
        expect(line.amountCents).toBeGreaterThan(0)
      }
    }

    const html = render(createElement(LernzettelSheet, { sheet }))
    expect(html).toContain('501 an 802')
    expect(html).toContain('802 an 670')
    expect(html).toContain('802 an 300')
    expect(html).toContain('12.000,00 €')
    expect(html).toContain('1.200,00 €')
    expect(html).toContain('10.800,00 €')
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

  it('beschreibt die BCG-Achsen nach BW-WGW im Lernzettel Produkt- und Preispolitik', () => {
    const sheet = getLernzettel('marketing-produkt-preis')!
    expect(sheet.merksatz).toMatch(/niedrig links nach hoch rechts/)
    expect(sheet.merksatz).toMatch(/niedrig unten nach hoch oben/)
    expect(sheet.merksatz).toMatch(/Question Marks oben links/)
    expect(sheet.merksatz).toMatch(/Stars oben rechts/)
    expect(sheet.merksatz).toMatch(/Poor Dogs unten links/)
    expect(sheet.merksatz).toMatch(/Cash Cows unten rechts/)
    const bcgRule = sheet.rules.find((rule) => rule.title.startsWith('BCG'))
    expect(bcgRule?.note).toMatch(/relativer Marktanteil niedrig links/)
    expect(bcgRule?.note).toMatch(/Marktwachstum niedrig unten/)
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
