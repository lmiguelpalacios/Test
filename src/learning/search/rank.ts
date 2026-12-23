import {
  allTokensMatch,
  foldSearchText,
  haystackContains,
  searchTokens,
  snippetAround,
} from './normalize'
import { SEARCH_RESULT_LIMIT, type SearchDocument, type SearchHit } from './types'

function keywordBlob(doc: SearchDocument): string {
  return doc.keywords.join(' ')
}

function documentBlob(doc: SearchDocument): string {
  const sections = (doc.sections ?? []).map((section) => `${section.label} ${section.text}`).join(' ')
  return [doc.title, doc.badge, keywordBlob(doc), doc.fulltext, sections].join(' ')
}

function titleScore(doc: SearchDocument, query: string, tokens: readonly string[]): number {
  const title = doc.title
  const foldedTitle = foldSearchText(title)
  const foldedQuery = foldSearchText(query)
  if (foldedTitle === foldedQuery) return 1000
  if (foldedTitle.startsWith(foldedQuery)) return 860
  if (allTokensMatch(title, tokens) && tokens.some((token) => haystackContains(title, token))) {
    return 700
  }
  return 0
}

function keywordScore(doc: SearchDocument, tokens: readonly string[]): number {
  const keywords = keywordBlob(doc)
  if (allTokensMatch(`${doc.title} ${keywords} ${doc.badge}`, tokens)) return 480
  if (tokens.some((token) => haystackContains(keywords, token) || haystackContains(doc.badge, token))) {
    return 420
  }
  return 0
}

function bestSection(doc: SearchDocument, tokens: readonly string[]) {
  const sections = doc.sections ?? []
  let winner: (typeof sections)[number] | undefined
  let winnerScore = 0
  for (const section of sections) {
    const haystack = `${section.label} ${section.text}`
    if (!tokens.some((token) => haystackContains(haystack, token))) continue
    let score = allTokensMatch(haystack, tokens) ? 2 : 1
    if (allTokensMatch(section.label, tokens)) score += 4
    if (section.hash.startsWith('diagram-') && allTokensMatch(haystack, tokens)) score += 2
    if (score > winnerScore) {
      winnerScore = score
      winner = section
    }
  }
  return winner
}

export function scoreDocument(doc: SearchDocument, query: string): number {
  const tokens = searchTokens(query)
  if (tokens.length === 0) return 0
  const blob = documentBlob(doc)
  if (!allTokensMatch(blob, tokens)) return 0

  const title = titleScore(doc, query, tokens)
  if (title > 0) return title + Math.min(40, tokens.length * 4)

  const keywords = keywordScore(doc, tokens)
  if (keywords > 0 && allTokensMatch(`${doc.title} ${keywordBlob(doc)} ${doc.badge}`, tokens)) {
    return keywords
  }
  if (keywords > 0) return 300
  return 180
}

export function searchDocuments(
  docs: readonly SearchDocument[],
  query: string,
  limit = SEARCH_RESULT_LIMIT,
): SearchHit[] {
  const trimmed = query.trim()
  if (!trimmed) return []

  const hits: SearchHit[] = []
  for (const doc of docs) {
    const score = scoreDocument(doc, trimmed)
    if (score <= 0) continue
    const tokens = searchTokens(trimmed)
    const section = bestSection(doc, tokens)
    const snippetSource =
      section && !allTokensMatch(doc.title, tokens)
        ? `${section.label}: ${section.text}`
        : allTokensMatch(doc.title, tokens)
          ? doc.fulltext || doc.title
          : doc.fulltext || keywordBlob(doc) || doc.title
    const hash = section?.hash
    hits.push({
      id: doc.id,
      title: doc.title,
      badge: doc.badge,
      snippet: snippetAround(snippetSource, trimmed),
      href: hash ? `${doc.href.split('#')[0]}#${hash}` : doc.href,
      score,
      themeId: doc.themeId,
      taskId: doc.taskId,
    })
  }

  hits.sort((left, right) => {
    if (right.score !== left.score) return right.score - left.score
    return left.title.localeCompare(right.title, 'de')
  })
  return hits.slice(0, limit)
}
