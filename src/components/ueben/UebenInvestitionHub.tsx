import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react'
import { useAccounting } from '../../accounting/AccountingContext'
import {
  buildThemeSummaries,
  EXERCISE_DIFFICULTY_LABELS,
  INV_FIN_THEME_IDS,
  isInvFinThemeId,
} from '../../learning/catalog'
import { getLernzettel } from '../../learning/lernzettel'
import {
  countCompletedIds,
  invFinHubCounts,
  practiceTaskPath,
  UEBEN_HUB_PATH,
} from '../../learning/uebenHub'
import { DemoBanner } from '../DemoBanner'
import { PageHeader } from '../PageHeader'

export function UebenInvestitionHub() {
  const { learning, persistWarning } = useAccounting()
  const counts = invFinHubCounts(learning)
  const themes = useMemo(
    () =>
      buildThemeSummaries(true, learning).filter((summary) =>
        isInvFinThemeId(summary.theme.id),
      ),
    [learning],
  )
  const progressById = useMemo(
    () => new Map(learning.progress.map((item) => [item.taskId, item])),
    [learning.progress],
  )

  return (
    <div className="page-stack">
      <DemoBanner detail={persistWarning} />
      <PageHeader
        title="Investition & Finanzierung"
        subtitle={`${counts.themeCount} Themen · ${counts.completed}/${counts.total} Aufgaben abgeschlossen`}
        actions={
          <Link to={UEBEN_HUB_PATH} className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden />
            Alle Übungsbereiche
          </Link>
        }
      />

      <section className="surface-block">
        <header className="surface-header">
          <h2 className="surface-title">Kapitel D–F im Überblick</h2>
        </header>
        <p className="learn-prose">
          Investitionsentscheidungen bewerten Zahlungsströme und Kosten. Finanzierungsentscheidungen
          wählen zwischen Eigen- und Fremdmitteln, Darlehen, Leasing und Innenfinanzierung. Bei der
          AG kommen Organe, Selbstfinanzierung und Kapitalerhöhungen hinzu. Die Themen folgen dem
          Bildungsplan Wirtschaftsgymnasium Baden-Württemberg (Profil Wirtschaft, Kapitel D–F).
        </p>
        <ul className="unit-list">
          {INV_FIN_THEME_IDS.map((themeId) => {
            const sheet = getLernzettel(themeId)
            return (
              <li key={themeId}>
                <Link to={`/lernen/${themeId}`} className="unit-row">
                  <div className="unit-row-main">
                    <p className="unit-row-title">
                      <BookOpen size={16} aria-hidden /> {sheet?.title ?? themeId}
                    </p>
                    <p className="unit-row-meta">{sheet?.kicker ?? 'Lernzettel'}</p>
                  </div>
                  <ArrowRight size={18} aria-hidden />
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      {themes.map((summary) => {
        const completed = countCompletedIds(
          summary.tasks.map((task) => task.id),
          learning,
        )
        return (
          <section key={summary.theme.id} className="surface-block">
            <header className="surface-header">
              <h2 className="surface-title">{summary.theme.title}</h2>
              <p className="panel-note">
                {completed}/{summary.taskCount} abgeschlossen · {summary.keyReadyCount}{' '}
                schlüsselreif
              </p>
            </header>
            <p className="learn-prose">{summary.theme.description}</p>
            <ul className="unit-list">
              {summary.tasks.map((task) => {
                const progress = progressById.get(task.id)
                return (
                  <li key={task.id}>
                    <Link to={practiceTaskPath(task)} className="unit-row">
                      <div className="unit-row-main">
                        <p className="unit-row-title">{task.title}</p>
                        <p className="unit-row-meta">
                          {EXERCISE_DIFFICULTY_LABELS[task.difficulty]}
                          {progress?.completed
                            ? ' · abgeschlossen'
                            : progress
                              ? ` · ${progress.attempts}× versucht`
                              : ''}
                        </p>
                      </div>
                      <ArrowRight size={18} aria-hidden />
                    </Link>
                  </li>
                )
              })}
            </ul>
            <Link to={`/ueben/themen/${summary.theme.id}`} className="btn btn-secondary">
              Thema öffnen
              <ArrowRight size={16} aria-hidden />
            </Link>
          </section>
        )
      })}
    </div>
  )
}
