import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAccounting } from '../../accounting/AccountingContext'
import {
  ABSCHLUSS_HUB_PATH,
  ABSCHLUSS_TOPIC_LABELS,
  getAbschlussExercise,
} from '../../learning/abschlussExercises'
import { EXERCISE_DIFFICULTY_LABELS } from '../../learning/catalog'
import { DemoBanner } from '../DemoBanner'
import { PageHeader } from '../PageHeader'
import { AbschlussExerciseForm } from './AbschlussExerciseForm'

export function AbschlussExercisePage() {
  const { taskId = '' } = useParams()
  const { learning, persistWarning, recordCatalogAttempt } = useAccounting()
  const task = getAbschlussExercise(taskId)
  const progress = learning.progress.find((item) => item.taskId === taskId)

  if (!task) {
    return <Navigate to={ABSCHLUSS_HUB_PATH} replace />
  }

  return (
    <div className="page-stack">
      <DemoBanner detail={persistWarning} />
      <PageHeader
        title={task.title}
        subtitle={`${EXERCISE_DIFFICULTY_LABELS[task.difficulty]} · ${ABSCHLUSS_TOPIC_LABELS[task.topic]}`}
        actions={
          <Link to={ABSCHLUSS_HUB_PATH} className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden />
            Zum Abschlussbereich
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
      <AbschlussExerciseForm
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
