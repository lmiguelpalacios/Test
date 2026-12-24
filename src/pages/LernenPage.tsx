import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react'
import { DemoBanner } from '../components/DemoBanner'
import { PageHeader } from '../components/PageHeader'
import { LernzettelOverview } from '../components/lernen/LernzettelOverview'
import { LernzettelSheet } from '../components/lernen/LernzettelSheet'
import { LernenSearch } from '../components/search/LernenSearch'
import { useAccounting } from '../accounting/AccountingContext'
import {
  CatalogLockBadge,
  UpgradeCallout,
  claimReasonLabel,
  useEntitlement,
  type ClaimResult,
} from '../entitlements'
import {
  getCurriculumUnit,
  getTopicArea,
  statusLabel,
} from '../learning/curriculum'
import { getLernzettel } from '../learning/lernzettel'
import { LEARNING_DIFFICULTY_LABELS } from '../types/learning'

export function LernenOverviewPage() {
  const { persistWarning } = useAccounting()

  return (
    <div className="page-stack">
      <DemoBanner detail={persistWarning} />
      <PageHeader
        title="Lernzettel-Sammlung"
        subtitle="Merksätze, Buchungsschemata und Beispiele zu den Grundlagen der Buchhaltung"
      />
      <LernenSearch />
      <LernzettelOverview />
    </div>
  )
}

export function LernenTopicPage() {
  const { topicId = '' } = useParams()
  const location = useLocation()
  const { learning, persistWarning, vatEnabled } = useAccounting()
  const { hasFullCatalog, canOpenCatalogTask, freeOpens } = useEntitlement()
  const sheet = getLernzettel(topicId)

  useEffect(() => {
    if (!sheet) return
    const hash = location.hash.replace(/^#/, '')
    const targetId = hash || `lernzettel-${sheet.id}`
    const frame = window.requestAnimationFrame(() => {
      const node = document.getElementById(targetId) ?? document.getElementById(`lernzettel-${sheet.id}`)
      if (!node) return
      node.scrollIntoView({ block: 'start', behavior: 'smooth' })
      if (node instanceof HTMLElement) node.focus({ preventScroll: true })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [sheet, location.hash])
  const area = useMemo(
    () => getTopicArea(topicId, vatEnabled, learning),
    [topicId, vatEnabled, learning],
  )
  const progressById = useMemo(
    () => new Map(learning.progress.map((item) => [item.taskId, item])),
    [learning.progress],
  )

  if (sheet) {
    return (
      <div className="page-stack">
        <DemoBanner detail={persistWarning} />
        <PageHeader
          title={sheet.title}
          subtitle={
            sheet.id.startsWith('klr-')
              ? `Lernzettel · ${sheet.kicker}`
              : 'Lernzettel · Schulkontenrahmen'
          }
          actions={
            <Link to="/lernen" className="btn btn-secondary">
              <ArrowLeft size={16} aria-hidden />
              Alle Lernzettel
            </Link>
          }
        />
        <LernenSearch />
        <LernzettelSheet sheet={sheet} showTitle={false} />
      </div>
    )
  }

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

      {!hasFullCatalog ? (
        <UpgradeCallout
          requiredPlan="flow"
          compact
          title="Free: eine Einheit in diesem Thema"
          detail={
            freeOpens[topicId]
              ? `Freigeschaltet: ${freeOpens[topicId]}. Weitere Einheiten mit Flow oder Ultra.`
              : 'Öffne eine Einheit — danach bleibt nur diese im Free-Tarif freigeschaltet.'
          }
        />
      ) : null}

      <ul className="unit-list">
        {area.units.map((unit) => {
          const progress = progressById.get(unit.id)
          const allowed = canOpenCatalogTask(area.id, unit.id)
          return (
            <li key={unit.id}>
              {allowed ? (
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
              ) : (
                <div className="unit-row catalog-task-locked">
                  <div className="unit-row-main">
                    <p className="unit-row-title catalog-task-locked-title">
                      {unit.number != null ? `${unit.number}. ` : ''}
                      {unit.title}
                    </p>
                    <p className="unit-row-meta">
                      {LEARNING_DIFFICULTY_LABELS[unit.difficulty]} ·{' '}
                      {statusLabel(unit.validationStatus)}
                    </p>
                    <CatalogLockBadge categoryId={area.id} taskId={unit.id} />
                  </div>
                </div>
              )}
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
  const { claimCatalogTask, canOpenCatalogTask, hasFullCatalog } = useEntitlement()
  const found = useMemo(
    () => getCurriculumUnit(unitId, vatEnabled, learning),
    [unitId, vatEnabled, learning],
  )
  const [claim, setClaim] = useState<ClaimResult | null>(null)
  const [claimLoading, setClaimLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    if (!found || found.area.id !== topicId) {
      setClaimLoading(false)
      return
    }
    setClaimLoading(true)
    void claimCatalogTask(topicId, unitId).then((result) => {
      if (cancelled) return
      setClaim(result)
      setClaimLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [found, topicId, unitId, claimCatalogTask])

  if (!found || found.area.id !== topicId) {
    return <Navigate to={topicId ? `/lernen/${topicId}` : '/lernen'} replace />
  }

  const { area, unit } = found
  const progress = learning.progress.find((item) => item.taskId === unit.id)
  const blocked =
    !hasFullCatalog &&
    !claimLoading &&
    claim != null &&
    !claim.allowed &&
    !canOpenCatalogTask(topicId, unitId)

  if (blocked) {
    return (
      <div className="page-stack">
        <DemoBanner detail={persistWarning} />
        <PageHeader
          title={unit.title}
          subtitle="Free-Limit erreicht"
          actions={
            <Link to={`/lernen/${area.id}`} className="btn btn-secondary">
              <ArrowLeft size={16} aria-hidden />
              Zurück
            </Link>
          }
        />
        <UpgradeCallout
          requiredPlan="flow"
          title="Einheit im Free-Tarif gesperrt"
          detail={
            claim
              ? `${claimReasonLabel(claim.reason)}${
                  claim.openedTaskId
                    ? ` Freigeschaltet ist „${claim.openedTaskId}“.`
                    : ''
                }`
              : claimReasonLabel('category_limit')
          }
        />
      </div>
    )
  }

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
                Zu dieser Einheit gibt es eine bewertete Übung. Das Journal bleibt davon
                unberührt, bis du eine Übernahme bestätigst.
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
              Für diese Einheit gibt es noch keine automatische Bewertung.
            </p>
          )}
        </article>
      </section>
    </div>
  )
}
