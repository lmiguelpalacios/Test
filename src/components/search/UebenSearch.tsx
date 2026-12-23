import { useCallback } from 'react'
import { useEntitlement } from '../../entitlements'
import { searchUeben } from '../../learning/search'
import type { SearchHit } from '../../learning/search/types'
import { LiveSearch } from './LiveSearch'

export function UebenSearch() {
  const { canOpenCatalogTask, hasFullCatalog } = useEntitlement()

  const hitsForQuery = useCallback(
    (query: string): SearchHit[] =>
      searchUeben(query).map((hit) => {
        if (!hit.themeId || !hit.taskId || hasFullCatalog) return hit
        return {
          ...hit,
          locked: !canOpenCatalogTask(hit.themeId, hit.taskId),
        }
      }),
    [canOpenCatalogTask, hasFullCatalog],
  )

  return (
    <LiveSearch
      label="Übungen durchsuchen"
      placeholder="BCG, Break-Even, Abitur 2019, Annuität …"
      hitsForQuery={hitsForQuery}
      emptyLabel="Keine Übung passt zu diesem Stichwort."
    />
  )
}
