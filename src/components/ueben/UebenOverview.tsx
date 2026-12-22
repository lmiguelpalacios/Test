import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, GraduationCap, Sparkles } from 'lucide-react'
import { useAccounting } from '../../accounting/AccountingContext'
import { FeatureGate, UpgradeCallout } from '../../entitlements'
import {
  buildThemeSummaries,
  EXERCISE_DIFFICULTY_LABELS,
  filterPracticeTasks,
  isNonBookingHubThemeId,
} from '../../learning/catalog'
import { UEBEN_HUB_PATH } from '../../learning/uebenHub'
import { DemoBanner } from '../DemoBanner'
import { PageHeader } from '../PageHeader'
import { UstFilter } from './UstFilter'
import { ustSearch, useUstFilter } from './ustFilterState'

export function UebenOverview() {
  const { learning, persistWarning } = useAccounting()
  const [vatMode, setVatMode] = useUstFilter()
  const themes = useMemo(() => {
    const summaries = buildThemeSummaries(true, learning).filter(
      (summary) => !isNonBookingHubThemeId(summary.theme.id),
    )
    if (vatMode === 'alle') return summaries
    return summaries
      .map((summary) => {
        const tasks = filterPracticeTasks(summary.tasks, { vatMode })
        return {
          ...summary,
          tasks,
          taskCount: tasks.length,
          keyReadyCount: tasks.filter((task) => task.validationStatus === 'key-ready').length,
          completedCount: tasks.filter((task) =>
            learning.progress.some((item) => item.taskId === task.id && item.completed),
          ).length,
        }
      })
      .filter((summary) => summary.taskCount > 0)
  }, [learning, vatMode])

  const totalTasks = themes.reduce((sum, item) => sum + item.taskCount, 0)
  const completedCount = themes.reduce((sum, item) => sum + item.completedCount, 0)
  const keyReady = themes.reduce((sum, item) => sum + item.keyReadyCount, 0)

  return (
    <div className="page-stack">
      <DemoBanner detail={persistWarning} />
      <PageHeader
        title="Buchungssätze"
        subtitle="Themenbibliothek mit bewerteten Buchungsaufgaben"
        actions={
          <>
            <span className="panel-badge">
              <GraduationCap size={14} aria-hidden /> {completedCount}/{totalTasks} ·{' '}
              {keyReady} schlüsselreif · {learning.totalPoints} Punkte
            </span>
            <Link to={UEBEN_HUB_PATH} className="btn btn-secondary">
              <ArrowLeft size={16} aria-hidden />
              Alle Übungsbereiche
            </Link>
          </>
        }
      />

      <FeatureGate
        feature="ultra_generator"
        fallback={
          <UpgradeCallout
            requiredPlan="ultra"
            compact
            title="Ultra-Generator"
            detail="Dynamische Buchungsfälle aus dem Schulkontenrahmen — nur in Ultra. Free und Flow nutzen den Katalog."
          />
        }
      >
        <section className="panel ultra-generator-teaser" aria-label="Ultra-Generator">
          <div className="panel-header">
            <h2 className="panel-title">Ultra-Generator</h2>
            <Link to="/ueben/generator" className="btn btn-primary">
              <Sparkles size={16} aria-hidden />
              Aufgabe erzeugen
            </Link>
          </div>
          <p className="panel-note">
            Vorlagen mit Umsatzsteuerbuchung und Vorlagen, in denen die
            Umsatzsteuerbuchung nicht berücksichtigt wird — validiert gegen
            Phase-1-Buchung und den Schulkontenrahmen, keine erfundenen Konten.
          </p>
        </section>
      </FeatureGate>

      <UstFilter value={vatMode} onChange={setVatMode} />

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
              to={`/ueben/themen/${theme.id}${ustSearch(vatMode)}`}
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
