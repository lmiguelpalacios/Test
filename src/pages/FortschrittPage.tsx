import { Link } from 'react-router-dom'
import { useMemo } from 'react'
import { DemoBanner } from '../components/DemoBanner'
import { PageHeader } from '../components/PageHeader'
import { useAccounting } from '../accounting/AccountingContext'
import { visibleLearningTasks, learningTaskMaxPoints } from '../data/learning-tasks'
import { buildCurriculum, statusLabel } from '../learning/curriculum'
import {
  LEARNING_DIFFICULTY_LABELS,
  LEARNING_TOPIC_LABELS,
} from '../types/learning'

export function FortschrittPage() {
  const { learning, persistWarning, vatEnabled } = useAccounting()
  const catalog = useMemo(() => visibleLearningTasks(vatEnabled), [vatEnabled])
  const curriculum = useMemo(
    () => buildCurriculum(vatEnabled, learning),
    [vatEnabled, learning],
  )
  const progressById = useMemo(
    () => new Map(learning.progress.map((item) => [item.taskId, item])),
    [learning.progress],
  )
  const completedCount = learning.progress.filter((item) => item.completed).length
  const attempts = learning.progress.reduce((sum, item) => sum + item.attempts, 0)

  return (
    <div className="page-stack">
      <DemoBanner
        detail={
          persistWarning ??
          'Fortschritt je Aufgabe. Lehrer lesen später den Stand; die Punktzahl ändern sie nicht.'
        }
      />
      <PageHeader
        title="Fortschritt"
        subtitle="Übersicht über abgeschlossene und offene Demo-Aufgaben"
      />

      <section className="stat-row" aria-label="Kennzahlen">
        <div className="stat-pill">
          <span className="stat-pill-label">Abgeschlossen</span>
          <span className="stat-pill-value">
            {completedCount}/{catalog.length}
          </span>
        </div>
        <div className="stat-pill">
          <span className="stat-pill-label">Punkte</span>
          <span className="stat-pill-value">{learning.totalPoints}</span>
        </div>
        <div className="stat-pill">
          <span className="stat-pill-label">Versuche</span>
          <span className="stat-pill-value">{attempts}</span>
        </div>
        <div className="stat-pill">
          <span className="stat-pill-label">Themen</span>
          <span className="stat-pill-value">{curriculum.length}</span>
        </div>
      </section>

      <section className="surface-block">
        <header className="surface-header">
          <h2 className="surface-title">Nach Themenbereich</h2>
          <Link to="/lernen" className="text-link">
            Zum Lernen
          </Link>
        </header>
        <ul className="topic-progress-list">
          {curriculum.map((area) => (
            <li key={area.id}>
              <Link to={`/lernen/${area.id}`} className="topic-progress-link">
                <span className="topic-progress-label">{area.title}</span>
                <span className="topic-progress-count">
                  {area.completedCount}/{area.units.length}
                </span>
                <span className="progress-track topic-track" aria-hidden>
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
            </li>
          ))}
        </ul>
      </section>

      <section className="surface-block">
        <header className="surface-header">
          <h2 className="surface-title">Aufgabenstand</h2>
          <Link to="/ueben" className="text-link">
            Zum Üben
          </Link>
        </header>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Aufgabe</th>
                <th>Thema</th>
                <th>Stufe</th>
                <th>Status</th>
                <th className="num">Punkte</th>
              </tr>
            </thead>
            <tbody>
              {catalog.map((task) => {
                const progress = progressById.get(task.id)
                return (
                  <tr key={task.id}>
                    <td>
                      <Link className="text-link" to={`/ueben/aufgaben/${task.id}`}>
                        {task.title}
                      </Link>
                    </td>
                    <td>{LEARNING_TOPIC_LABELS[task.topic]}</td>
                    <td>{LEARNING_DIFFICULTY_LABELS[task.difficulty]}</td>
                    <td>
                      {progress?.completed ? (
                        <span className="status-badge paid">abgeschlossen</span>
                      ) : progress ? (
                        <span className="status-badge open">
                          offen · {progress.attempts}×
                        </span>
                      ) : (
                        <span className="muted">nicht begonnen</span>
                      )}
                    </td>
                    <td className="num">
                      {progress
                        ? `${progress.bestScore}/${learningTaskMaxPoints(task, vatEnabled)}`
                        : `—/${learningTaskMaxPoints(task, vatEnabled)}`}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="panel-footnote">
          Kursnotizen mit Status „{statusLabel('contradictory')}“ oder „
          {statusLabel('no-solution')}“ erscheinen unter Lernen, werden hier aber nicht
          bewertet.
        </p>
      </section>
    </div>
  )
}
