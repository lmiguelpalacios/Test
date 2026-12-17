import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { GraduationCap } from 'lucide-react'
import { useAccounting } from '../../accounting/AccountingContext'
import { buildThemeSummaries, EXERCISE_DIFFICULTY_LABELS } from '../../learning/catalog'
import { DemoBanner } from '../DemoBanner'
import { PageHeader } from '../PageHeader'

export function UebenOverview() {
  const { learning, persistWarning, vatEnabled } = useAccounting()
  const themes = useMemo(
    () => buildThemeSummaries(vatEnabled, learning),
    [vatEnabled, learning],
  )

  const totalTasks = themes.reduce((sum, item) => sum + item.taskCount, 0)
  const completedCount = themes.reduce((sum, item) => sum + item.completedCount, 0)
  const keyReady = themes.reduce((sum, item) => sum + item.keyReadyCount, 0)

  return (
    <div className="page-stack">
      <DemoBanner
        detail={
          persistWarning ??
          'Themenbibliothek aus Kursquellen. Automatisch bewertet werden nur schlüsselreife Aufgaben. Ohne USt zuerst, dann mit USt.'
        }
      />
      <PageHeader
        title="Üben"
        subtitle="Elf Themen · Filter nach Schwierigkeit, Typ und Umsatzsteuer"
        actions={
          <span className="panel-badge">
            <GraduationCap size={14} aria-hidden /> {completedCount}/{totalTasks} ·{' '}
            {keyReady} schlüsselreif · {learning.totalPoints} Punkte
          </span>
        }
      />

      <section className="kpi-grid accounting-kpi-grid" aria-label="Übungsstand">
        <article className="kpi-card">
          <p className="kpi-label">Aufgaben</p>
          <p className="kpi-value">{totalTasks}</p>
        </article>
        <article className="kpi-card">
          <p className="kpi-label">Abgeschlossen</p>
          <p className="kpi-value">{completedCount}</p>
        </article>
        <article className="kpi-card">
          <p className="kpi-label">Schlüsselreif</p>
          <p className="kpi-value">{keyReady}</p>
        </article>
        <article className="kpi-card">
          <p className="kpi-label">Punkte</p>
          <p className="kpi-value">{learning.totalPoints}</p>
        </article>
      </section>

      <section className="topic-grid" aria-label="Übungsthemen">
        {themes.map((summary, index) => {
          const { theme, taskCount, completedCount: done, difficultyMix, keyReadyCount } =
            summary
          const mix = [
            difficultyMix.leicht ? `${difficultyMix.leicht} ${EXERCISE_DIFFICULTY_LABELS.leicht}` : null,
            difficultyMix.mittel ? `${difficultyMix.mittel} ${EXERCISE_DIFFICULTY_LABELS.mittel}` : null,
            difficultyMix.schwer ? `${difficultyMix.schwer} ${EXERCISE_DIFFICULTY_LABELS.schwer}` : null,
          ]
            .filter(Boolean)
            .join(' · ')

          return (
            <Link
              key={theme.id}
              to={`/ueben/themen/${theme.id}`}
              className="topic-tile"
              style={{ animationDelay: `${Math.min(index, 10) * 40}ms` }}
            >
              <div className="topic-tile-top">
                <span className="topic-index" aria-hidden>
                  {String(theme.order).padStart(2, '0')}
                </span>
                <span className="topic-count">
                  {done}/{taskCount}
                </span>
              </div>
              <h2 className="topic-tile-title">{theme.title}</h2>
              <p className="topic-tile-meta">{theme.description}</p>
              <p className="topic-tile-meta">
                {keyReadyCount} schlüsselreif
                {taskCount - keyReadyCount > 0
                  ? ` · ${taskCount - keyReadyCount} ohne Auto-Bewertung`
                  : ''}
              </p>
              <p className="topic-tile-meta">{mix}</p>
              <span className="progress-track" aria-hidden>
                <span
                  className="progress-fill"
                  style={{
                    width: `${taskCount ? (done / taskCount) * 100 : 0}%`,
                  }}
                />
              </span>
            </Link>
          )
        })}
      </section>
    </div>
  )
}
