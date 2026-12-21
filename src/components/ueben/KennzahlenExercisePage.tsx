import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAccounting } from '../../accounting/AccountingContext'
import { EXERCISE_DIFFICULTY_LABELS } from '../../learning/catalog'
import {
  getKennzahlenExercise,
  KENNZAHLEN_HUB_PATH,
  KENNZAHL_FORMULAS,
} from '../../learning/kennzahlenExercises'
import { DemoBanner } from '../DemoBanner'
import { PageHeader } from '../PageHeader'
import { KennzahlenExerciseForm } from './KennzahlenExerciseForm'

export function KennzahlenExercisePage() {
  const { taskId = '' } = useParams()
  const { learning, persistWarning, recordCatalogAttempt } = useAccounting()
  const task = getKennzahlenExercise(taskId)
  const progress = learning.progress.find((item) => item.taskId === taskId)

  if (!task) {
    return <Navigate to={KENNZAHLEN_HUB_PATH} replace />
  }

  return (
    <div className="page-stack">
      <DemoBanner detail={persistWarning} />
      <PageHeader
        title={task.title}
        subtitle={`${EXERCISE_DIFFICULTY_LABELS[task.difficulty]} · ${KENNZAHL_FORMULAS[task.kennzahl].title}`}
        actions={
          <Link to={KENNZAHLEN_HUB_PATH} className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden />
            Zum Kennzahlenbereich
          </Link>
        }
      />
      <section className="surface-block learn-section">
        <p className="learn-prose">{task.prompt}</p>
        {progress ? (
          <p className="panel-note">
            Stand: {progress.completed ? 'abgeschlossen' : 'offen'} · {progress.attempts}{' '}
            {progress.attempts === 1 ? 'Versuch' : 'Versuche'}
          </p>
        ) : null}
      </section>
      <KennzahlenExerciseForm
        task={task}
        onChecked={(result) => {
          void recordCatalogAttempt(task.id, {
            score: result.ok ? task.maxPoints : 0,
            maxPoints: task.maxPoints,
            fullyCorrect: result.ok,
          })
        }}
      />
    </div>
  )
}
