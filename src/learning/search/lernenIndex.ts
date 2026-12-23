import { DIAGRAM_CAPTIONS, DIAGRAM_TITLES } from '../../components/lernen/diagrams/registry'
import { LERNZETTEL, lernzettelPath, type Lernzettel } from '../lernzettel'
import { searchDocuments } from './rank'
import type { SearchDocument, SearchHit, SearchSection } from './types'

function ruleText(sheet: Lernzettel): string[] {
  return sheet.rules.flatMap((rule) => {
    if (rule.kind === 'formula') {
      return [rule.title, rule.numerator, rule.denominator, rule.note ?? '']
    }
    return [rule.title, rule.soll, rule.haben, rule.note ?? '']
  })
}

function sectionsFor(sheet: Lernzettel): SearchSection[] {
  const sections: SearchSection[] = [
    {
      hash: `lernzettel-${sheet.id}-merksatz`,
      label: 'Merksatz',
      text: sheet.merksatz,
    },
  ]
  for (const diagramId of sheet.diagrams ?? []) {
    sections.push({
      hash: `diagram-${diagramId}`,
      label: DIAGRAM_TITLES[diagramId],
      text: `${DIAGRAM_TITLES[diagramId]} ${DIAGRAM_CAPTIONS[diagramId]}`,
    })
  }
  sheet.rules.forEach((rule, index) => {
    const body =
      rule.kind === 'formula'
        ? `${rule.numerator} ${rule.denominator} ${rule.note ?? ''}`
        : `${rule.soll} ${rule.haben} ${rule.note ?? ''}`
    sections.push({
      hash: `rule-${sheet.id}-${index}`,
      label: rule.title,
      text: body,
    })
  })
  sections.push({
    hash: `lernzettel-${sheet.id}-beispiel`,
    label: 'Beispiel',
    text: sheet.example.prompt,
  })
  sections.push({
    hash: `lernzettel-${sheet.id}-stolperfallen`,
    label: 'Stolperfallen',
    text: sheet.pitfalls.join(' '),
  })
  return sections
}

export function buildLernenSearchIndex(
  sheets: readonly Lernzettel[] = LERNZETTEL,
): SearchDocument[] {
  return sheets.map((sheet) => {
    const diagramBits = (sheet.diagrams ?? []).flatMap((id) => [
      DIAGRAM_TITLES[id],
      DIAGRAM_CAPTIONS[id],
    ])
    const keywords = [
      sheet.kicker,
      ...sheet.rules.map((rule) => rule.title),
      ...diagramBits,
      ...sheet.accountNumbers,
    ]
    const fulltext = [
      sheet.merksatz,
      ...ruleText(sheet),
      sheet.example.prompt,
      ...sheet.pitfalls,
      ...diagramBits,
    ].join(' ')
    return {
      id: `lernen:${sheet.id}`,
      surface: 'lernen' as const,
      title: sheet.title,
      badge: sheet.kicker,
      href: lernzettelPath(sheet.id),
      keywords,
      fulltext,
      sections: sectionsFor(sheet),
    }
  })
}

let cached: SearchDocument[] | null = null

export function lernenSearchIndex(): SearchDocument[] {
  cached ??= buildLernenSearchIndex()
  return cached
}

export function searchLernen(query: string, limit?: number): SearchHit[] {
  return searchDocuments(lernenSearchIndex(), query, limit)
}
