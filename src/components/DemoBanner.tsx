import { Info } from 'lucide-react'
import { useAccounting } from '../accounting/AccountingContext'

interface DemoBannerProps {
  /** Optionaler Kurzhinweis für die aktuelle Seite. */
  detail?: string
}

export function DemoBanner({ detail }: DemoBannerProps) {
  const { isLocalDemoMode } = useAccounting()

  if (!isLocalDemoMode) {
    return (
      <div className="demo-banner demo-banner-online" role="status">
        <Info size={16} aria-hidden />
        <span>
          Online — dein Lernfortschritt und deine Übungsdaten sind gespeichert.
          {detail ? ` ${detail}` : ''}
        </span>
      </div>
    )
  }

  return (
    <div className="demo-banner" role="status">
      <Info size={16} aria-hidden />
      <span>
        Demo — Übungsdaten bleiben in diesem Browser.
        {detail ? ` ${detail}` : ''}
      </span>
    </div>
  )
}
