import { useSearchParams } from 'react-router-dom'
import type { VatMode } from '../../learning/catalog'

export type UstFilterValue = 'alle' | VatMode

export function parseUstFilter(value: string | null): UstFilterValue {
  if (value === 'mit' || value === 'ohne') return value
  return 'alle'
}

export function useUstFilter(): [UstFilterValue, (next: UstFilterValue) => void] {
  const [params, setParams] = useSearchParams()
  const value = parseUstFilter(params.get('ust'))

  function setValue(next: UstFilterValue) {
    const nextParams = new URLSearchParams(params)
    if (next === 'alle') nextParams.delete('ust')
    else nextParams.set('ust', next)
    setParams(nextParams, { replace: true })
  }

  return [value, setValue]
}

export function ustSearch(value: UstFilterValue): string {
  return value === 'alle' ? '' : `?ust=${value}`
}
