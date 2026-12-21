import { Link } from 'react-router-dom'
import { useMemo } from 'react'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CircleDashed,
  PencilLine,
} from 'lucide-react'
import { DemoBanner } from '../components/DemoBanner'
import { useAccounting } from '../accounting/AccountingContext'
import { companyInfo } from '../data/demo-data'
import { buildPracticeCatalog } from '../learning/catalog'
import { practiceProgressTarget } from '../learning/uebenHub'
import {
  buildCurriculum,
  lastTouchedUnit,
  nextRecommendedUnit,
  statusLabel,
} from '../learning/curriculum'
import { useAuth } from '../auth/AuthContext'

function greetingForHour(hour: number): string {
  if (hour < 11) return 'Guten Morgen'
  if (hour < 18) return 'Guten Tag'
  return 'Guten Abend'
}

export function DashboardPage() {
  const { learning, persistWarning, vatEnabled, entries, totals } = useAccounting()
  const { user } = useAuth()
  const displayName = user?.email?.split('@')[0] ?? 'du'

  const catalog = useMemo(() => buildPracticeCatalog(vatEnabled), [vatEnabled])
  const curriculum = useMemo(
    () => buildCurriculum(vatEnabled, learning),
    [vatEnabled, learning],
  )
  const completedCount = learning.progress.filter((item) => item.completed).length
  const startedCount = learning.progress.filter(
    (item) => !item.completed && item.attempts > 0,
  ).length
  const continueUnit = useMemo(
    () => lastTouchedUnit(vatEnabled, learning) ?? nextRecommendedUnit(vatEnabled, learning),
    [vatEnabled, learning],
  )
  const recommended = useMemo(
    () => nextRecommendedUnit(vatEnabled, learning),
    [vatEnabled, learning],
  )
  const recentProgress = useMemo(() => {
    return [...learning.progress]
      .filter((item) => item.lastAttemptAt || item.completed)
      .sort((a, b) => (b.lastAttemptAt ?? '').localeCompare(a.lastAttemptAt ?? ''))
      .slice(0, 5)
  }, [learning.progress])

  const hour = new Date().getHours()
  const greeting = greetingForHour(hour)

  const nextSteps = [
    continueUnit
      ? {
          id: 'continue',
          title: continueUnit.title,
          detail: 'Einheit fortsetzen',
          to: continueUnit.practicePath ?? `/lernen/${continueUnit.topic}`,
        }
      : null,
    recommended && recommended.id !== continueUnit?.id
      ? {
          id: 'next',
          title: recommended.title,
          detail: 'Nächste schlüsselreife Aufgabe',
          to: recommended.practicePath ?? `/lernen/${recommended.topic}`,
        }
      : null,
    {
      id: 'lernen',
      title: 'Lernzettel öffnen',
      detail: 'Merksätze und Buchungsschemata zu den Grundlagen',
      to: '/lernen',
    },
    {
      id: 'ueben',
      title: 'Üben starten',
      detail: `${catalog.length} Aufgaben in der Übungsbibliothek`,
      to: '/ueben',
    },
  ].filter(Boolean) as { id: string; title: string; detail: string; to: string }[]

  return (
    <div className="page-stack learn-home">
      <DemoBanner detail={persistWarning} />

      <section className="home-hero" aria-labelledby="home-greeting">
        <div className="home-hero-copy">
          <p className="home-kicker">FiBuFlow · Finanzbuchhaltung</p>
          <h1 id="home-greeting" className="home-title">
            {greeting}, {displayName}
          </h1>
          <p className="home-lead">
            {companyInfo.name} — Buchungssätze lernen, üben und den Fortschritt im Blick
            behalten.
          </p>
          <div className="home-cta-row">
            {continueUnit ? (
              <Link
                to={continueUnit.practicePath ?? `/lernen/${continueUnit.topic}`}
                className="btn btn-primary"
              >
                Weiterlernen
                <ArrowRight size={16} aria-hidden />
              </Link>
            ) : (
              <Link to="/lernen" className="btn btn-primary">
                Mit Lernen starten
                <ArrowRight size={16} aria-hidden />
              </Link>
            )}
            <Link to="/ueben" className="btn btn-secondary">
              <PencilLine size={16} aria-hidden />
              Üben
            </Link>
          </div>
        </div>

        <div className="home-standing" aria-label="Aktueller Stand">
          <p className="home-standing-label">Dein Stand</p>
          <p className="home-standing-value">
            {completedCount}
            <span className="home-standing-of">/{catalog.length}</span>
          </p>
          <p className="home-standing-meta">
            Aufgaben abgeschlossen · {learning.totalPoints} Punkte
          </p>
          <div
            className="progress-track"
            role="progressbar"
            aria-valuenow={completedCount}
            aria-valuemin={0}
            aria-valuemax={catalog.length || 1}
            aria-label="Abgeschlossene Demo-Aufgaben"
          >
            <span
              className="progress-fill"
              style={{
                width: `${catalog.length ? (completedCount / catalog.length) * 100 : 0}%`,
              }}
            />
          </div>
          <ul className="home-standing-stats">
            <li>
              <CircleDashed size={14} aria-hidden />
              {startedCount} begonnen
            </li>
            <li>
              <CheckCircle2 size={14} aria-hidden />
              {completedCount} fertig
            </li>
            <li>
              <BookOpen size={14} aria-hidden />
              {entries.length} Journalbuchungen
            </li>
          </ul>
        </div>
      </section>

      <section className="home-split" aria-label="Weiter und Empfehlungen">
        <div className="surface-block">
          <header className="surface-header">
            <h2 className="surface-title">Weiterlernen</h2>
            <p className="surface-note">
              {continueUnit
                ? 'Zuletzt berührt oder nächste offene Einheit'
                : 'Noch keine Einheit begonnen'}
            </p>
          </header>
          {continueUnit ? (
            <Link
              to={continueUnit.practicePath ?? `/lernen/${continueUnit.topic}`}
              className="continue-row"
            >
              <div>
                <p className="continue-title">{continueUnit.title}</p>
                <p className="continue-meta">
                  {statusLabel(continueUnit.validationStatus)}
                  {continueUnit.practicePath ? ' · Übung verfügbar' : ' · nur Theoriehinweis'}
                </p>
              </div>
              <ArrowRight size={18} aria-hidden />
            </Link>
          ) : (
            <p className="empty-state">Öffne Lernen und wähle einen Themenbereich.</p>
          )}
        </div>

        <div className="surface-block">
          <header className="surface-header">
            <h2 className="surface-title">Nächste Schritte</h2>
            <p className="surface-note">Aus dem vorhandenen Kurskatalog</p>
          </header>
          <ul className="step-list">
            {nextSteps.map((step) => (
              <li key={step.id}>
                <Link to={step.to} className="step-link">
                  <span>
                    <span className="step-title">{step.title}</span>
                    <span className="step-detail">{step.detail}</span>
                  </span>
                  <ArrowRight size={16} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="home-split home-split-wide" aria-label="Aktivität und Themen">
        <div className="surface-block">
          <header className="surface-header">
            <h2 className="surface-title">Aktivität</h2>
            <p className="surface-note">
              Lernversuche und Journal · {totals.entryCount} Buchungen
            </p>
          </header>
          {recentProgress.length === 0 ? (
            <p className="empty-state">Noch keine bewerteten Versuche.</p>
          ) : (
            <ul className="activity-plain">
              {recentProgress.map((item) => {
                const task = catalog.find((entry) => entry.id === item.taskId)
                const extra = practiceProgressTarget(item.taskId)
                return (
                  <li key={item.taskId}>
                    <Link
                      to={task ? `/ueben/aufgaben/${item.taskId}` : extra.path}
                      className="activity-plain-link"
                    >
                      <span>
                        <span className="activity-plain-title">
                          {task?.title ?? extra.title ?? item.taskId}
                        </span>
                        <span className="activity-plain-meta">
                          {item.completed ? 'Abgeschlossen' : `${item.attempts}× versucht`}
                          {item.lastAttemptAt
                            ? ` · ${new Date(item.lastAttemptAt).toLocaleDateString('de-DE')}`
                            : ''}
                        </span>
                      </span>
                      <span className="activity-plain-score">
                        {item.bestScore}
                        {task ? `/${task.maxPoints}` : ''}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="surface-block">
          <header className="surface-header">
            <h2 className="surface-title">Themenfortschritt</h2>
            <Link to="/lernen" className="text-link">
              Alle Bereiche
            </Link>
          </header>
          <ul className="topic-progress-list">
            {curriculum.slice(0, 6).map((area) => {
              const total = area.units.length
              const done = area.completedCount
              return (
                <li key={area.id}>
                  <Link to={`/lernen/${area.id}`} className="topic-progress-link">
                    <span className="topic-progress-label">{area.title}</span>
                    <span className="topic-progress-count">
                      {done}/{total}
                    </span>
                    <span className="progress-track topic-track" aria-hidden>
                      <span
                        className="progress-fill"
                        style={{ width: `${total ? (done / total) * 100 : 0}%` }}
                      />
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      </section>
    </div>
  )
}
