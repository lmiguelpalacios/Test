import { Link, Navigate, useParams } from 'react-router-dom'
import { useMemo } from 'react'
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react'
import { DemoBanner } from '../components/DemoBanner'
import { PageHeader } from '../components/PageHeader'
import { useAccounting } from '../accounting/AccountingContext'
import {
  buildCurriculum,
  getCurriculumUnit,
  getTopicArea,
  statusLabel,
} from '../learning/curriculum'
import { LEARNING_DIFFICULTY_LABELS } from '../types/learning'

export function LernenOverviewPage() {
  const { learning, persistWarning, vatEnabled } = useAccounting()
  const areas = useMemo(
    () => buildCurriculum(vatEnabled, learning),
    [vatEnabled, learning],
  )

  return (
    <div className="page-stack">
      <DemoBanner
        detail={
          persistWarning ??
          'Inhalte stammen nur aus dem bestehenden Aufgabenkatalog und den Kursnotizen. Keine erfundenen Schlüssel.'
        }
      />
      <PageHeader
        title="Lernen"
        subtitle="Elf Themen aus dem Kurskatalog — Theorie und Übungspfad"
      />

      <section className="topic-grid" aria-label="Themenbereiche">
        {areas.map((area, index) => (
          <Link
            key={area.id}
            to={`/lernen/${area.id}`}
            className="topic-tile"
            style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
          >
            <div className="topic-tile-top">
              <span className="topic-index" aria-hidden>
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="topic-count">
                {area.completedCount}/{area.units.length}
              </span>
            </div>
            <h2 className="topic-tile-title">{area.title}</h2>
            <p className="topic-tile-meta">
              {area.keyReadyCount} schlüsselreif
              {area.units.length - area.keyReadyCount > 0
                ? ` · ${area.units.length - area.keyReadyCount} ohne Bewertung`
                : ''}
            </p>
            <span className="progress-track" aria-hidden>
              <span
                className="progress-fill"
                style={{
                  width: `${
                    area.units.length
                      ? (area.completedCount / area.units.length) * 100
                      : 0
                  }%`,
                }}
              />
            </span>
          </Link>
        ))}
      </section>
    </div>
  )
}

export function LernenTopicPage() {
  const { topicId = '' } = useParams()
  const { learning, persistWarning, vatEnabled } = useAccounting()
  const area = useMemo(
    () => getTopicArea(topicId, vatEnabled, learning),
    [topicId, vatEnabled, learning],
  )
  const progressById = useMemo(
    () => new Map(learning.progress.map((item) => [item.taskId, item])),
    [learning.progress],
  )

  if (!area) {
    return <Navigate to="/lernen" replace />
  }

  return (
    <div className="page-stack">
      <DemoBanner detail={persistWarning} />
      <PageHeader
        title={area.title}
        subtitle={`${area.units.length} Einheiten · ${area.completedCount} abgeschlossen`}
        actions={
          <Link to="/lernen" className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden />
            Alle Themen
          </Link>
        }
      />

      <ul className="unit-list">
        {area.units.map((unit) => {
          const progress = progressById.get(unit.id)
          return (
            <li key={unit.id}>
              <Link to={`/lernen/${area.id}/${unit.id}`} className="unit-row">
                <div className="unit-row-main">
                  <p className="unit-row-title">
                    {unit.number != null ? `${unit.number}. ` : ''}
                    {unit.title}
                  </p>
                  <p className="unit-row-meta">
                    {LEARNING_DIFFICULTY_LABELS[unit.difficulty]} ·{' '}
                    {statusLabel(unit.validationStatus)}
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
    </div>
  )
}

export function LernenUnitPage() {
  const { topicId = '', unitId = '' } = useParams()
  const { learning, persistWarning, vatEnabled } = useAccounting()
  const found = useMemo(
    () => getCurriculumUnit(unitId, vatEnabled, learning),
    [unitId, vatEnabled, learning],
  )

  if (!found || found.area.id !== topicId) {
    return <Navigate to={topicId ? `/lernen/${topicId}` : '/lernen'} replace />
  }

  const { area, unit } = found
  const progress = learning.progress.find((item) => item.taskId === unit.id)

  return (
    <div className="page-stack">
      <DemoBanner detail={persistWarning} />
      <PageHeader
        title={unit.title}
        subtitle={`${area.title} · ${LEARNING_DIFFICULTY_LABELS[unit.difficulty]} · ${statusLabel(unit.validationStatus)}`}
        actions={
          <Link to={`/lernen/${area.id}`} className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden />
            Zurück
          </Link>
        }
      />

      <section className="learn-sections">
        <article className="surface-block learn-section">
          <header className="surface-header">
            <h2 className="surface-title">
              <BookOpen size={18} aria-hidden />
              Theorie
            </h2>
          </header>
          <p className="learn-prose">{unit.prompt}</p>
          {unit.explanation ? (
            <div className="learn-explain">
              <p className="learn-explain-label">Erläuterung aus dem Katalog</p>
              <p className="learn-prose">{unit.explanation}</p>
            </div>
          ) : (
            <p className="panel-note">
              Zu dieser Einheit liegt im Katalog keine separate Erläuterung vor.
            </p>
          )}
          {unit.validationStatus !== 'key-ready' ? (
            <p className="learn-status-note" role="status">
              {unit.validationStatus === 'contradictory'
                ? 'Quellen widersprechen sich — keine automatische Bewertung.'
                : 'Kein Lösungsschlüssel in den Unterlagen — keine automatische Bewertung.'}
            </p>
          ) : null}
        </article>

        <article className="surface-block learn-section">
          <header className="surface-header">
            <h2 className="surface-title">Übung</h2>
          </header>
          {unit.practicePath ? (
            <>
              <p className="learn-prose">
                Diese Einheit hat eine schlüsselreife Demo-Aufgabe. Die Bewertung läuft im
                Üben-Bereich; das Journal wird dabei nicht stillschweigend beschrieben.
              </p>
              {progress ? (
                <p className="panel-note">
                  Stand: {progress.bestScore}
                  {unit.maxPoints != null ? `/${unit.maxPoints}` : ''} Punkte
                  {progress.completed ? ' · abgeschlossen' : ` · ${progress.attempts} Versuche`}
                </p>
              ) : (
                <p className="panel-note">Noch nicht begonnen.</p>
              )}
              <Link to={unit.practicePath} className="btn btn-primary">
                Zur Übung
                <ArrowRight size={16} aria-hidden />
              </Link>
            </>
          ) : (
            <p className="learn-prose">
              Für diese Kursnotiz gibt es keinen Bewertungsschlüssel. Sie bleibt als
              Hinweis sichtbar und wird nicht automatisch bewertet.
            </p>
          )}
        </article>
      </section>
    </div>
  )
}
