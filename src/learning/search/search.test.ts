import { describe, expect, it } from 'vitest'
import { CATALOG_EXERCISES } from '../catalog'
import { ABSCHLUSS_EXERCISES } from '../abschlussExercises'
import { KENNZAHLEN_EXERCISES } from '../kennzahlenExercises'
import { LERNZETTEL } from '../lernzettel'
import { BCG_FIELDS, BCG_X_AXIS } from '../../components/lernen/diagrams/MarketingBcg'
import { foldSearchText, haystackContains } from './normalize'
import { buildLernenSearchIndex, searchLernen } from './lernenIndex'
import { buildUebenSearchIndex, searchUeben, serializeSearchIndex } from './uebenIndex'
import { UEBEN_SPOILER_KEYS } from './types'

describe('Suchnormalisierung', () => {
  it('faltet Großschreibung und Umlaute', () => {
    expect(foldSearchText('Annuität')).toBe('annuitaet')
    expect(haystackContains('Annuitätendarlehen', 'annuitaet')).toBe(true)
    expect(haystackContains('Produktlebenszyklus', 'lebenszyklus')).toBe(true)
    expect(haystackContains('§ 101 AktG', '§ 101')).toBe(true)
  })
})

describe('Lernzettel-Suche', () => {
  it('indexiert alle Lernzettel mit Titel, Kapitel, Formeln und Diagrammen', () => {
    const index = buildLernenSearchIndex()
    expect(index).toHaveLength(LERNZETTEL.length)
    for (const sheet of LERNZETTEL) {
      const doc = index.find((item) => item.id === `lernen:${sheet.id}`)
      expect(doc, sheet.id).toBeTruthy()
      expect(doc?.title).toBe(sheet.title)
      expect(doc?.badge).toBe(sheet.kicker)
      expect(doc?.href).toBe(`/lernen/${sheet.id}`)
      expect(doc?.fulltext).toContain(sheet.merksatz.slice(0, 24))
      for (const rule of sheet.rules) {
        expect(doc?.keywords.join(' ')).toContain(rule.title)
      }
    }
    const marketing = index.find((item) => item.id === 'lernen:marketing-produkt-preis')
    expect(marketing?.keywords.join(' ')).toMatch(/BCG-Matrix/)
    expect(marketing?.keywords.join(' ')).toMatch(/Produktlebenszyklus/)
    expect(marketing?.sections?.some((section) => section.hash === 'diagram-marketing-bcg')).toBe(
      true,
    )
  })

  it('findet BCG und Produktlebenszyklus und rankt Titeltreffer vor Volltext', () => {
    const bcg = searchLernen('BCG')
    expect(bcg.length).toBeGreaterThan(0)
    expect(bcg[0]?.href).toContain('/lernen/marketing-produkt-preis')
    expect(bcg[0]?.href).toContain('#diagram-marketing-bcg')
    expect(bcg[0]?.badge).toMatch(/Marketing/)
    expect(bcg[0]?.snippet.length).toBeGreaterThan(8)

    const plz = searchLernen('Produktlebenszyklus')
    expect(plz[0]?.href).toContain('/lernen/marketing-produkt-preis')

    const titleHits = searchLernen('Skonto')
    expect(titleHits[0]?.title).toMatch(/Skonto/)
    expect(titleHits[0]?.score).toBeGreaterThan(titleHits[1]?.score ?? 0)

    expect(searchLernen('annuitaet')[0]?.href).toContain('/lernen/fin-darlehen')
    expect(searchLernen('§ 101').some((hit) => hit.href.includes('ag-grundlagen'))).toBe(true)
    expect(searchLernen('Anlagendeckungsgrad')[0]?.href).toContain('/lernen/jahresabschlussanalyse')
  })
})

describe('Übungs-Suche', () => {
  it('indexiert Bereiche, Themen, Kennzahlen, BWL-Themen und Original-Abitur ohne Spoilerfelder', () => {
    const index = buildUebenSearchIndex()
    expect(index.some((doc) => doc.id === 'ueben:category:kennzahlen')).toBe(true)
    expect(index.some((doc) => doc.id === 'ueben:category:abitur')).toBe(true)
    expect(index.some((doc) => doc.themeId === 'klr-kostenanalyse')).toBe(true)
    expect(index.some((doc) => doc.taskId === 'ex-mp-01')).toBe(true)
    expect(index.some((doc) => doc.href === '/ueben/abitur')).toBe(true)

    const serialized = serializeSearchIndex(index)
    for (const key of UEBEN_SPOILER_KEYS) {
      expect(serialized.includes(`"${key}"`), key).toBe(false)
    }

    for (const task of CATALOG_EXERCISES) {
      const doc = index.find((item) => item.taskId === task.id && item.id.startsWith('ueben:task:'))
      expect(doc, task.id).toBeTruthy()
      const blob = `${doc?.title} ${doc?.keywords.join(' ')} ${doc?.fulltext}`
      if (task.explanation && !task.prompt.includes(task.explanation.slice(0, 40))) {
        expect(blob.includes(task.explanation.slice(0, 48)), task.id).toBe(false)
      }
      if (task.expectedChoice) {
        expect(JSON.stringify(doc).includes('"correctOptionId"'), task.id).toBe(false)
        expect(JSON.stringify(doc).includes('"expectedChoice"'), task.id).toBe(false)
      }
      if (task.expectedLines.length > 0) {
        const journal = task.expectedLines
          .map((line) => `${line.accountNumber} ${line.side} ${(line.amountCents / 100).toFixed(2)}`)
          .join('; ')
        if (!task.prompt.includes(journal)) {
          expect(blob.includes(journal), `${task.id} journal`).toBe(false)
        }
      }
    }

    for (const task of KENNZAHLEN_EXERCISES) {
      const doc = index.find((item) => item.id === `ueben:kennzahl:${task.id}`)
      expect(doc?.fulltext.includes(task.explanation), task.id).toBe(false)
      expect(String(doc?.fulltext).includes(String(task.expectedPercent))).toBe(
        task.prompt.includes(String(task.expectedPercent)),
      )
    }

    for (const task of ABSCHLUSS_EXERCISES) {
      const doc = index.find((item) => item.id === `ueben:abschluss:${task.id}`)
      expect(doc?.fulltext.includes(task.explanation), task.id).toBe(false)
    }
  })

  it('liefert Autocomplete-Treffer für BCG, Produktlebenszyklus und Abitur 2019 ohne Lösungssnippets', () => {
    const bcg = searchUeben('BCG')
    expect(bcg.some((hit) => hit.title.includes('BCG'))).toBe(true)
    expect(bcg[0]?.title).toMatch(/BCG/)

    const plz = searchUeben('Produktlebenszyklus')
    expect(plz.length).toBeGreaterThan(0)
    expect(plz.some((hit) => /Produktlebenszyklus|Produkt- & Preispolitik|Produkt- und Preispolitik/.test(`${hit.title} ${hit.snippet}`))).toBe(
      true,
    )

    const abi = searchUeben('Abitur 2019')
    expect(abi.length).toBeGreaterThan(0)
    expect(abi[0]?.title).toMatch(/Abitur 2019/)
    expect(abi.every((hit) => !hit.snippet.includes('185.000'))).toBe(true)

    const leak = searchUeben('185.000,00')
    expect(leak.every((hit) => hit.taskId !== 'ex-abi-01a')).toBe(true)

    const bcgTask = CATALOG_EXERCISES.find((task) => task.id === 'ex-mp-01')!
    const explanationHits = searchUeben(bcgTask.explanation!.slice(0, 42))
    expect(explanationHits.every((hit) => hit.taskId !== 'ex-mp-01')).toBe(true)
  })

  it('hält die BCG-Achsenorientierung für die Regression bereit', () => {
    expect(BCG_X_AXIS.left).toBe('niedrig')
    expect(BCG_X_AXIS.right).toBe('hoch')
    expect(BCG_FIELDS.map((field) => field.title)).toEqual([
      'Question Mark',
      'Star',
      'Poor Dog',
      'Cash Cow',
    ])
  })
})
