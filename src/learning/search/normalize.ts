/** Case- und umlautfreundliche Faltung für Autovervollständigung. */
export function foldSearchText(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replaceAll('ä', 'ae')
    .replaceAll('ö', 'oe')
    .replaceAll('ü', 'ue')
    .replaceAll('ß', 'ss')
}

/** Zusätzliche Form ohne Umlaut-Digraphen, damit „Annuität“ und „Annuitat“ treffen. */
export function foldSearchLoose(value: string): string {
  return foldSearchText(value)
    .replaceAll('ae', 'a')
    .replaceAll('oe', 'o')
    .replaceAll('ue', 'u')
}

export function searchTokens(query: string): string[] {
  const folded = foldSearchText(query)
  return folded
    .split(/[^a-z0-9§]+/i)
    .map((token) => token.trim())
    .filter((token) => token.length > 0)
}

export function haystackContains(haystack: string, token: string): boolean {
  if (!token) return true
  const strictHay = foldSearchText(haystack)
  const looseHay = foldSearchLoose(haystack)
  const strictToken = foldSearchText(token)
  const looseToken = foldSearchLoose(token)
  return strictHay.includes(strictToken) || looseHay.includes(looseToken)
}

export function allTokensMatch(haystack: string, tokens: readonly string[]): boolean {
  return tokens.every((token) => haystackContains(haystack, token))
}

export function snippetAround(text: string, query: string, radius = 56): string {
  const source = text.replace(/\s+/g, ' ').trim()
  if (!source) return ''
  const tokens = searchTokens(query)
  const folded = foldSearchText(source)
  let index = -1
  for (const token of tokens) {
    const at = folded.indexOf(foldSearchText(token))
    if (at >= 0) {
      index = at
      break
    }
    const looseAt = foldSearchLoose(source).indexOf(foldSearchLoose(token))
    if (looseAt >= 0) {
      index = Math.min(looseAt, source.length - 1)
      break
    }
  }
  if (index < 0) {
    return source.length <= radius * 2 ? source : `${source.slice(0, radius * 2).trim()}…`
  }
  const start = Math.max(0, index - radius)
  const end = Math.min(source.length, index + radius)
  const prefix = start > 0 ? '…' : ''
  const suffix = end < source.length ? '…' : ''
  return `${prefix}${source.slice(start, end).trim()}${suffix}`
}
