import { useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft, RotateCcw } from 'lucide-react'
import { useAccounting } from '../../accounting/AccountingContext'
import {
  CatalogLockBadge,
  UpgradeCallout,
  useEntitlement,
} from '../../entitlements'
import {
  buildThemeSummaries,
  EXERCISE_DIFFICULTY_LABELS,
  EXERCISE_TYPE_LABELS,
  filterPracticeTasks,
  isKlrThemeId,
  VAT_MODE_LABELS,
  type ExerciseType,
} from '../../learning/catalog'
import { getLernzettel } from '../../learning/lernzettel'
import { UEBEN_KLR_PATH } from '../../learning/uebenHub'
import { UstFilter } from './UstFilter'
import { ustSearch, useUstFilter } from './ustFilterState'
import { statusLabel } from '../../learning/catalogStatus'
import type { LearningDifficulty } from '../../types/learning'
import { DemoBanner } from '../DemoBanner'
import { PageHeader } from '../PageHeader'

export function UebenThemePage() {
  const { themeId = '' } = useParams()
  const { learning, persistWarning } = useAccounting()
  const { hasFullCatalog, canOpenCatalogTask, freeOpens } = useEntitlement()
  const [difficulty, setDifficulty] = useState<'alle' | LearningDifficulty>('alle')
  const [exerciseType, setExerciseType] = useState<'alle' | ExerciseType>('alle')
  const [vatMode, setVatMode] = useUstFilter()
  const [hideCompleted, setHideCompleted] = useState(false)

  const summary = useMemo(
    () => buildThemeSummaries(true, learning).find((item) => item.theme.id === themeId),
    [themeId, learning],
  )

  const progressById = useMemo(
    () => new Map(learning.progress.map((item) => [item.taskId, item])),
    [learning.progress],
  )

  const isKlr = isKlrThemeId(themeId)
  const effectiveVatMode = isKlr ? 'alle' : vatMode

  const rows = useMemo(() => {
    if (!summary) return []
    return filterPracticeTasks(summary.tasks, {
      difficulty,
      exerciseType,
      vatMode: effectiveVatMode,
      includeCompleted: hideCompleted ? false : true,
      progressById,
    })
  }, [summary, difficulty, exerciseType, effectiveVatMode, hideCompleted, progressById])

  if (!summary) {
    return <Navigate to="/ueben" replace />
  }

  const typesInTheme = [
    ...new Set(summary.tasks.map((task) => task.exerciseType)),
  ] as ExerciseType[]
  const sheet = isKlr ? getLernzettel(themeId) : undefined
  const backPath = isKlr ? UEBEN_KLR_PATH : `/ueben/buchungssaetze${ustSearch(vatMode)}`
  const backLabel = isKlr ? 'Zur KLR-Übersicht' : 'Alle Buchungsthemen'

  return (
    <div className="page-stack">
      <DemoBanner detail={persistWarning} />
      <PageHeader
        title={summary.theme.title}
        subtitle={`${summary.taskCount} Aufgaben · ${summary.completedCount} abgeschlossen · ${summary.keyReadyCount} schlüsselreif`}
        actions={
          <Link to={backPath} className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden />
            {backLabel}
          </Link>
        }
      />

      <p className="panel-note">{summary.theme.description}</p>
      {sheet ? (
        <p className="panel-note">
          <Link to={`/lernen/${themeId}`} className="text-link">
            Lernzettel {sheet.title}
          </Link>
        </p>
      ) : null}

      {isKlr ? null : <UstFilter value={vatMode} onChange={setVatMode} />}

      {!hasFullCatalog ? (
        <UpgradeCallout
          requiredPlan="flow"
          compact
          title="Free: eine Aufgabe in diesem Thema"
          detail={
            freeOpens[themeId]
              ? `Freigeschaltet: ${freeOpens[themeId]}. Weitere Aufgaben mit Flow oder Ultra.`
              : 'Öffne eine Aufgabe — danach bleibt nur diese im Free-Tarif freigeschaltet.'
          }
        />
      ) : null}

      <section className="panel">
        <div className="sales-toolbar">
          <label className="form-field">
            <span>Schwierigkeit</span>
            <select
              value={difficulty}
              onChange={(event) =>
                setDifficulty(event.target.value as 'alle' | LearningDifficulty)
              }
            >
              <option value="alle">Alle</option>
              {(Object.keys(EXERCISE_DIFFICULTY_LABELS) as LearningDifficulty[]).map((id) => (
                <option key={id} value={id}>
                  {EXERCISE_DIFFICULTY_LABELS[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="form-field">
            <span>Aufgabentyp</span>
            <select
              value={exerciseType}
              onChange={(event) =>
                setExerciseType(event.target.value as 'alle' | ExerciseType)
              }
            >
              <option value="alle">Alle</option>
              {typesInTheme.map((id) => (
                <option key={id} value={id}>
                  {EXERCISE_TYPE_LABELS[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="form-field checkbox-field">
            <span>Nur offene</span>
            <input
              type="checkbox"
              checked={hideCompleted}
              onChange={(event) => setHideCompleted(event.target.checked)}
            />
          </label>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Aufgabe</th>
                <th>Typ</th>
                <th>Stufe</th>
                {isKlr ? null : <th>USt</th>}
                <th>Status</th>
                <th>Fortschritt</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((task) => {
                const progress = progressById.get(task.id)
                const path = `/ueben/themen/${themeId}/${task.id}`
                const allowed = canOpenCatalogTask(themeId, task.id)
                return (
                  <tr
                    key={task.id}
                    className={allowed ? undefined : 'catalog-task-locked'}
                  >
                    <td>
                      {allowed ? (
                        <Link className="text-link" to={path}>
                          {task.number != null ? `${task.number}. ` : ''}
                          {task.title}
                        </Link>
                      ) : (
                        <span className="catalog-task-locked-title">
                          {task.number != null ? `${task.number}. ` : ''}
                          {task.title}
                        </span>
                      )}
                      {isKlr ? null : (
                        <div className="muted" style={{ fontSize: '0.85em' }}>
                          {task.amountKind}
                        </div>
                      )}
                      <CatalogLockBadge categoryId={themeId} taskId={task.id} />
                    </td>
                    <td>{EXERCISE_TYPE_LABELS[task.exerciseType]}</td>
                    <td>{EXERCISE_DIFFICULTY_LABELS[task.difficulty]}</td>
                    {isKlr ? null : <td>{VAT_MODE_LABELS[task.vatMode]}</td>}
                    <td>{statusLabel(task.validationStatus)}</td>
                    <td>
                      {progress?.completed ? (
                        <span className="status-row">
                          <span className="status-badge paid">abgeschlossen</span>
                          <Link to={path} className="text-link redo-link" title="Erneut üben">
                            <RotateCcw size={14} aria-hidden />
                            Nochmal
                          </Link>
                        </span>
                      ) : progress ? (
                        <span className="status-badge open">offen · {progress.attempts}×</span>
                      ) : (
                        <span className="muted">nicht begonnen</span>
                      )}
                    </td>
                  </tr>
                )
              })}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={isKlr ? 5 : 6} className="muted">
                    Keine Aufgaben für diese Filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
