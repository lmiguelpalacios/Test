import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useAccounting } from '../../accounting/AccountingContext'
import {
  ABITUR_THEME_IDS,
  buildThemeSummaries,
  EXERCISE_DIFFICULTY_LABELS,
  isAbiturThemeId,
} from '../../learning/catalog'
import {
  abiturHubCounts,
  countCompletedIds,
  practiceTaskPath,
  UEBEN_HUB_PATH,
} from '../../learning/uebenHub'
import { DemoBanner } from '../DemoBanner'
import { PageHeader } from '../PageHeader'

export function UebenAbiturHub() {
  const { learning, persistWarning } = useAccounting()
  const counts = abiturHubCounts(learning)
  const themes = useMemo(
    () =>
      buildThemeSummaries(true, learning).filter((summary) =>
        isAbiturThemeId(summary.theme.id),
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
        title="Original-Abituraufgaben (BWL BW)"
        subtitle={`${counts.themeCount} Thema · ${counts.completed}/${counts.total} Aufgaben abgeschlossen`}
        actions={
          <Link to={UEBEN_HUB_PATH} className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden />
            Alle Übungsbereiche
          </Link>
        }
      />

      <section className="surface-block">
        <header className="surface-header">
          <h2 className="surface-title">Schriftliche Abiturprüfung BWL</h2>
        </header>
        <p className="learn-prose">
          Die Aufgaben greifen Teilaufgaben aus schriftlichen Abiturprüfungen im Fach
          Betriebswirtschaftslehre am Wirtschaftsgymnasium Baden-Württemberg auf. Die
          Sachverhalte nutzen die geprüften Originalzahlen und decken Kosten- und
          Leistungsrechnung, Investition, Finanzierung, die Aktiengesellschaft,
          Bewertung und Kennzahlen ab.
        </p>
        <ul className="unit-list">
          {ABITUR_THEME_IDS.map((themeId) => (
            <li key={themeId}>
              <Link to={`/ueben/themen/${themeId}`} className="unit-row">
                <div className="unit-row-main">
                  <p className="unit-row-title">Original-Abituraufgaben (BWL BW)</p>
                  <p className="unit-row-meta">Themenübersicht öffnen</p>
                </div>
                <ArrowRight size={18} aria-hidden />
              </Link>
            </li>
          ))}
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
