import { useState } from 'react'
import type { PracticeCheckResult } from '../../learning/practiceCheck'

export function PracticeFeedback({ result }: { result: PracticeCheckResult }) {
  const [showSolution, setShowSolution] = useState(false)
  const reveal = result.ok || showSolution

  return (
    <div
      className={result.ok ? 'practice-feedback is-ok' : 'practice-feedback is-bad'}
      role="status"
    >
      <p className="practice-feedback-lead">{result.feedback}</p>
      <div className="learn-explain">
        {!reveal && result.hint ? (
          <>
            <p className="learn-explain-label">Hinweis</p>
            <p className="learn-prose">{result.hint}</p>
          </>
        ) : null}
        {reveal ? (
          result.explanation || result.ok ? (
            <>
              <p className="learn-explain-label">Erklärung</p>
              {result.explanation ? <p className="learn-prose">{result.explanation}</p> : null}
              <ol className="practice-steps">
                {result.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </>
          ) : (
            <p className="panel-note">
              Die vollständige Musterlösung erscheint nach der richtigen Antwort.
            </p>
          )
        ) : (
          <>
            <p className="panel-note">
              Die vollständige Musterlösung erscheint nach der richtigen Lösung oder auf
              Wunsch.
            </p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowSolution(true)}
            >
              Musterlösung anzeigen
            </button>
          </>
        )}
      </div>
    </div>
  )
}
