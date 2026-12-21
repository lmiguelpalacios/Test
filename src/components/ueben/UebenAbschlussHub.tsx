import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useAccounting } from '../../accounting/AccountingContext'
import { EXERCISE_DIFFICULTY_LABELS, EXERCISE_TYPE_LABELS } from '../../learning/catalog'
import {
  countCompleted,
  listAbschlussPracticeTasks,
  practiceTaskPath,
  UEBEN_HUB_PATH,
} from '../../learning/uebenHub'
import { statusLabel } from '../../learning/catalogStatus'
import { DemoBanner } from '../DemoBanner'
import { PageHeader } from '../PageHeader'

export function UebenAbschlussHub() {
  const { learning, persistWarning } = useAccounting()
  const tasks = useMemo(() => listAbschlussPracticeTasks(), [])
  const completed = countCompleted(tasks, learning)
  const progressById = useMemo(
    () => new Map(learning.progress.map((item) => [item.taskId, item])),
    [learning.progress],
  )

  return (
    <div className="page-stack">
      <DemoBanner detail={persistWarning} />
      <PageHeader
        title="Kontenabschluss, GuV & Bilanz"
        subtitle={`${tasks.length} vorhandene Aufgaben · ${completed} abgeschlossen`}
        actions={
          <Link to={UEBEN_HUB_PATH} className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden />
            Alle Übungsbereiche
          </Link>
        }
      />

      <section className="surface-block">
        <header className="surface-header">
          <h2 className="surface-title">Geführter Abschluss</h2>
        </header>
        <p className="learn-prose">
          Der bestehende Trainingsfall schließt das Journal über GuV und Schlussbilanz.
          Interaktive Katalogaufgaben zu T-Konten, GuV und Bilanz folgen darunter.
        </p>
        <Link to="/berichte/abschluss" className="btn btn-primary">
          Abschluss üben
          <ArrowRight size={16} aria-hidden />
        </Link>
      </section>

      <section className="surface-block">
        <header className="surface-header">
          <h2 className="surface-title">Vorhandene Abschlussaufgaben</h2>
        </header>
        {tasks.length === 0 ? (
          <p className="panel-note">Noch keine Abschlussaufgaben im Katalog.</p>
        ) : (
          <ul className="unit-list">
            {tasks.map((task) => {
              const progress = progressById.get(task.id)
              return (
                <li key={task.id}>
                  <Link to={practiceTaskPath(task)} className="unit-row">
                    <div className="unit-row-main">
                      <p className="unit-row-title">{task.title}</p>
                      <p className="unit-row-meta">
                        {EXERCISE_TYPE_LABELS[task.exerciseType]} ·{' '}
                        {EXERCISE_DIFFICULTY_LABELS[task.difficulty]} ·{' '}
                        {statusLabel(task.validationStatus)}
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
        )}
      </section>

      <section className="surface-block ueben-slot" aria-label="Nächster Ausbau">
        <header className="surface-header">
          <h2 className="surface-title">Interaktive Abschlussaufgaben</h2>
        </header>
        <p className="learn-prose">
          Dieser Bereich ist für die nächsten Kontenabschluss-, GuV- und Bilanzaufgaben
          vorbereitet. Die bestehenden URLs der Katalogaufgaben bleiben unverändert.
        </p>
      </section>
    </div>
  )
}
