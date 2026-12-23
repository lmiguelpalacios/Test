import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { LernzettelSheet } from '../LernzettelSheet'
import { LERNZETTEL, getLernzettel, type LernzettelDiagramId } from '../../../learning/lernzettel'
import { DIAGRAM_CAPTIONS, DIAGRAMS, LERNZETTEL_DIAGRAM_IDS } from './index'
import { BCG_FIELDS, BCG_X_AXIS, BCG_Y_AXIS } from './MarketingBcg'

const VALID_IDS = new Set<string>(LERNZETTEL_DIAGRAM_IDS)

function renderDiagram(id: LernzettelDiagramId) {
  return renderToStaticMarkup(createElement(DIAGRAMS[id]))
}

describe('Lernzettel-Diagramme', () => {
  it('kennt alle zehn Diagramm-IDs in Registry und Captions', () => {
    expect(LERNZETTEL_DIAGRAM_IDS).toHaveLength(10)
    expect(Object.keys(DIAGRAMS).sort()).toEqual([...LERNZETTEL_DIAGRAM_IDS].sort())
    expect(Object.keys(DIAGRAM_CAPTIONS).sort()).toEqual([...LERNZETTEL_DIAGRAM_IDS].sort())
  })

  it('ordnet jede in LERNZETTEL referenzierte Diagramm-ID der Registry zu', () => {
    const referenced = LERNZETTEL.flatMap((sheet) => sheet.diagrams ?? [])
    expect(referenced.length).toBeGreaterThan(0)
    for (const id of referenced) {
      expect(DIAGRAMS[id], id).toBeTypeOf('function')
      expect(VALID_IDS.has(id), id).toBe(true)
    }
  })

  it('hält jeden DIAGRAMS-Schlüssel als gültige LernzettelDiagramId', () => {
    for (const key of Object.keys(DIAGRAMS)) {
      expect(VALID_IDS.has(key), key).toBe(true)
      expect(LERNZETTEL_DIAGRAM_IDS).toContain(key)
    }
  })

  it('hängt die geforderten Diagramme an die passenden Lernzettel', () => {
    expect(getLernzettel('klr-kostenanalyse')?.diagrams).toEqual(['klr-break-even'])
    expect(getLernzettel('klr-deckungsbeitrag')?.diagrams).toEqual(['klr-relativer-db'])
    expect(getLernzettel('inv-statisch')?.diagrams).toEqual(['inv-kritische-menge'])
    expect(getLernzettel('marketing-produkt-preis')?.diagrams).toEqual(['marketing-plz', 'marketing-bcg'])
    expect(getLernzettel('fin-darlehen')?.diagrams).toEqual(['fin-darlehensarten'])
    expect(getLernzettel('fin-leasing-innen')?.diagrams).toEqual(['fin-leasing-korridor'])
    expect(getLernzettel('ag-grundlagen-selbstfinanzierung')?.diagrams).toEqual(['ag-organigramm'])
    expect(getLernzettel('jahresabschlussanalyse')?.diagrams).toEqual(['ja-strukturbilanz'])
    expect(getLernzettel('beschaffung-instrumente-lager')?.diagrams).toEqual(['beschaffung-abc'])
  })

  it('rendert jedes Diagramm ohne Fehler mit role, title und Beschreibung', () => {
    for (const id of LERNZETTEL_DIAGRAM_IDS) {
      expect(() => renderDiagram(id), id).not.toThrow()
      const html = renderDiagram(id)
      expect(html, id).toContain('<svg')
      expect(html, id).toContain('role="img"')
      expect(html, id).toContain('<title')
      expect(html, id).toContain('<desc')
      expect(html, id).toContain('aria-labelledby')
      expect(html, id).toContain('viewBox=')
      expect(html, id).toContain('width="100%"')
    }
  })

  it('rendert das interaktive Darlehensdiagramm serverseitig mit SVG und Umschalter', () => {
    const html = renderDiagram('fin-darlehensarten')
    expect(html).toContain('<svg')
    expect(html).toContain('Annuitätendarlehen')
    expect(html).toContain('Abzahlungsdarlehen')
    expect(html).toContain('Fälligkeitsdarlehen')
    expect(html).toContain('Zins')
    expect(html).toContain('Tilgung')
  })

  it('zeigt im AG-Organigramm die korrekten AktG-Paragraphen', () => {
    const html = renderDiagram('ag-organigramm')
    expect(html).toContain('§ 101 AktG')
    expect(html).toContain('§ 111 AktG')
    expect(html).toContain('§ 84 AktG')
    expect(html).toContain('§ 76 AktG')
    expect(html).toContain('Überwachung · § 111 AktG')
    expect(html).toContain('wählt Aufsichtsrat · § 101 AktG')
    expect(html).toContain('bestellt · § 84 AktG')
    expect(html).toContain('Leitung · § 76 AktG')
    expect(html).not.toContain('§ 95 AktG')
    expect(html).not.toContain('Kontrolle · § 95')
    expect(DIAGRAM_CAPTIONS['ag-organigramm']).toMatch(/§ 101 AktG/)
    expect(DIAGRAM_CAPTIONS['ag-organigramm']).toMatch(/§ 84 AktG/)
    expect(DIAGRAM_CAPTIONS['ag-organigramm']).toMatch(/§ 111 AktG/)
    expect(DIAGRAM_CAPTIONS['ag-organigramm']).toMatch(/§ 76 AktG/)
    expect(DIAGRAM_CAPTIONS['ag-organigramm']).not.toMatch(/§ 95 AktG/)
  })

  it('zeichnet die BCG-Achsen nach BW-WGW mit niedrig links und hoch rechts', () => {
    expect(BCG_X_AXIS.left).toBe('niedrig')
    expect(BCG_X_AXIS.right).toBe('hoch')
    expect(BCG_Y_AXIS.bottom).toBe('niedrig')
    expect(BCG_Y_AXIS.top).toBe('hoch')
    expect(BCG_FIELDS.find((field) => field.quadrant === 'top-left')).toMatchObject({
      title: 'Question Mark',
      x: 168,
      y: 78,
    })
    expect(BCG_FIELDS.find((field) => field.quadrant === 'top-right')).toMatchObject({
      title: 'Star',
      x: 392,
      y: 78,
    })
    expect(BCG_FIELDS.find((field) => field.quadrant === 'bottom-left')).toMatchObject({
      title: 'Poor Dog',
      x: 168,
      y: 214,
    })
    expect(BCG_FIELDS.find((field) => field.quadrant === 'bottom-right')).toMatchObject({
      title: 'Cash Cow',
      x: 392,
      y: 214,
    })

    const html = renderDiagram('marketing-bcg')
    expect(html).toContain('Relativer Marktanteil')
    expect(html).toContain('Marktwachstum')
    expect(html).toContain('niedrig')
    expect(html).toContain('hoch')
    expect(html).toMatch(/waagerechte Achse zeigt den relativen Marktanteil von niedrig links nach hoch rechts/)
    expect(html).toMatch(/senkrechte Achse zeigt das Marktwachstum von niedrig unten nach hoch oben/)
    expect(html).not.toMatch(/hoch ← → niedrig/)
    expect(html).not.toMatch(/von hoch nach niedrig/)
    expect(html).toContain('data-quadrant="top-left"')
    expect(html).toContain('data-x="168"')
    expect(html).toContain('data-y="78"')
    expect(html).toContain('data-quadrant="top-right"')
    expect(html).toContain('data-x="392"')
    expect(html).toContain('data-quadrant="bottom-left"')
    expect(html).toContain('data-y="214"')
    expect(html).toContain('data-quadrant="bottom-right"')

    const topLeft = html.slice(
      html.indexOf('data-quadrant="top-left"'),
      html.indexOf('data-quadrant="top-right"'),
    )
    const topRight = html.slice(
      html.indexOf('data-quadrant="top-right"'),
      html.indexOf('data-quadrant="bottom-left"'),
    )
    const bottomLeft = html.slice(
      html.indexOf('data-quadrant="bottom-left"'),
      html.indexOf('data-quadrant="bottom-right"'),
    )
    const bottomRight = html.slice(html.indexOf('data-quadrant="bottom-right"'))
    expect(topLeft).toContain('Question Mark')
    expect(topRight).toContain('Star')
    expect(bottomLeft).toContain('Poor Dog')
    expect(bottomRight).toContain('Cash Cow')
    expect(DIAGRAM_CAPTIONS['marketing-bcg']).toMatch(/niedrig links nach hoch rechts/)
    expect(DIAGRAM_CAPTIONS['marketing-bcg']).toMatch(/niedrig unten nach hoch oben/)
  })

  it('zeigt Diagramme im Lernzettel nach dem Merksatz', () => {
    const sheet = getLernzettel('klr-kostenanalyse')!
    const html = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(LernzettelSheet, { sheet })),
    )
    const merksatzAt = html.indexOf('Kernaussage / Merksatz')
    const diagramAt = html.indexOf('lernzettel-diagram')
    const rulesAt = html.indexOf('Regeln und Formeln')
    expect(merksatzAt).toBeGreaterThan(-1)
    expect(diagramAt).toBeGreaterThan(merksatzAt)
    expect(rulesAt).toBeGreaterThan(diagramAt)
    expect(html).toContain('Break-even-Point')
    expect(html).toContain(DIAGRAM_CAPTIONS['klr-break-even'])
  })
})
