import { Link } from 'react-router-dom'
import { GraduationCap } from 'lucide-react'
import { useAccounting } from '../../accounting/AccountingContext'
import { buildPracticeCatalog } from '../../learning/catalog'
import {
  hubCategoriesWithProgress,
  UEBEN_HUB_CATEGORIES,
  type UebenHubCategory,
} from '../../learning/uebenHub'
import { DemoBanner } from '../DemoBanner'
import { PageHeader } from '../PageHeader'

export function UebenHubGrid({
  categories = UEBEN_HUB_CATEGORIES,
}: {
  categories?: readonly UebenHubCategory[]
}) {
  return (
    <section className="topic-grid ueben-hub-grid" aria-label="Übungsbereiche">
      {categories.map((category, index) => (
        <Link
          key={category.id}
          to={category.path}
          className="topic-tile"
          style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
        >
          <div className="topic-tile-top">
            <span className="topic-index" aria-hidden>
              {String(index + 1).padStart(2, '0')}
            </span>
            <span className="topic-count">{category.statusLabel}</span>
          </div>
          <h2 className="topic-tile-title">{category.title}</h2>
          <p className="topic-tile-meta">{category.description}</p>
        </Link>
      ))}
    </section>
  )
}

export function UebenHub() {
  const { learning, persistWarning } = useAccounting()
  const catalog = buildPracticeCatalog()
  const completedCount = learning.progress.filter((item) => item.completed).length

  return (
    <div className="page-stack">
      <DemoBanner detail={persistWarning} />
      <PageHeader
        title="Üben"
        subtitle="Übungsbereiche nach Thema — Buchungssätze, Abschluss, Kennzahlen, KLR, Investition & Finanzierung"
        actions={
          <span className="panel-badge">
            <GraduationCap size={14} aria-hidden /> {completedCount}/{catalog.length} ·{' '}
            {learning.totalPoints} Punkte
          </span>
        }
      />
      <UebenHubGrid categories={hubCategoriesWithProgress(learning)} />
    </div>
  )
}
