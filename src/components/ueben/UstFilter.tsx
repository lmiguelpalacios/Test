import { VAT_MODE_LABELS } from '../../learning/catalog'
import type { UstFilterValue } from './ustFilterState'

const OPTIONS: { id: UstFilterValue; label: string }[] = [
  { id: 'alle', label: VAT_MODE_LABELS.alle },
  { id: 'mit', label: 'Mit USt' },
  { id: 'ohne', label: 'Ohne USt' },
]

export function UstFilter({
  value,
  onChange,
}: {
  value: UstFilterValue
  onChange: (next: UstFilterValue) => void
}) {
  return (
    <div className="ust-filter" role="group" aria-label="Umsatzsteuer filtern">
      <p className="ust-filter-label">Umsatzsteuer</p>
      <div className="ust-filter-segments">
        {OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`ust-filter-segment${value === option.id ? ' is-active' : ''}`}
            aria-pressed={value === option.id}
            onClick={() => onChange(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
