import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useAccounting } from '../../accounting/AccountingContext'
import { EXERCISE_DIFFICULTY_LABELS } from '../../learning/catalog'
import {
  KENNZAHLEN_EXERCISES,
  KENNZAHL_FORMULAS,
  kennzahlenExercisePath,
} from '../../learning/kennzahlenExercises'
import { countCompletedIds, UEBEN_HUB_PATH } from '../../learning/uebenHub'
import { DemoBanner } from '../DemoBanner'
import { PageHeader } from '../PageHeader'

export function UebenKennzahlenHub() {
  const { learning, persistWarning } = useAccounting()
  const completed = countCompletedIds(
    KENNZAHLEN_EXERCISES.map((task) => task.id),
    learning,
  )
  const progressById = useMemo(
    () => new Map(learning.progress.map((item) => [item.taskId, item])),
    [learning.progress],
  )

  return (
    <div className="page-stack">
      <DemoBanner detail={persistWarning} />
      <PageHeader
        title="BWL-Kennzahlen"
        subtitle={`${KENNZAHLEN_EXERCISES.length} Aufgaben · ${completed} abgeschlossen`}
        actions={
          <Link to={UEBEN_HUB_PATH} className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden />
            Alle Übungsbereiche
          </Link>
        }
      />

      <section className="surface-block">
        <header className="surface-header">
          <h2 className="surface-title">Lernzettel</h2>
        </header>
        <p className="learn-prose">
          Formeln zu Kapitalstruktur, Anlagendeckung, Liquidität und Rentabilität stehen
          auf dem Lernzettel. Die Aufgaben darunter rechnen mit Mini-Bilanz und GuV.
        </p>
        <Link to="/lernen/bwl-kennzahlen" className="btn btn-secondary">
          Lernzettel BWL-Kennzahlen
          <ArrowRight size={16} aria-hidden />
        </Link>
      </section>

      <section className="surface-block">
        <header className="surface-header">
          <h2 className="surface-title">Interaktive Kennzahlenaufgaben</h2>
        </header>
        <ul className="unit-list">
          {KENNZAHLEN_EXERCISES.map((task) => {
            const progress = progressById.get(task.id)
            return (
              <li key={task.id}>
                <Link to={kennzahlenExercisePath(task.id)} className="unit-row">
                  <div className="unit-row-main">
                    <p className="unit-row-title">{task.title}</p>
                    <p className="unit-row-meta">
                      {KENNZAHL_FORMULAS[task.kennzahl].title} ·{' '}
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
      </section>
    </div>
  )
}
