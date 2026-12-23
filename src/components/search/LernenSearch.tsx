import { useCallback } from 'react'
import { searchLernen } from '../../learning/search'
import { LiveSearch } from './LiveSearch'

export function LernenSearch() {
  const hitsForQuery = useCallback((query: string) => searchLernen(query), [])
  return (
    <LiveSearch
      label="Lernzettel durchsuchen"
      placeholder="BCG, Produktlebenszyklus, Skonto, § 101 …"
      hitsForQuery={hitsForQuery}
      emptyLabel="Kein Lernzettel passt zu diesem Stichwort."
    />
  )
}
