import { useState } from 'react'
import {
  emptyKennzahlenAnswer,
  evaluateKennzahlenExercise,
  KENNZAHL_FORMULAS,
  type KennzahlenAnswer,
  type KennzahlenExercise,
} from '../../learning/kennzahlenExercises'
import type { PracticeCheckResult } from '../../learning/practiceCheck'
import { MiniBalanceCard } from './MiniBalanceCard'
import { PracticeFeedback } from './PracticeFeedback'

export function KennzahlenExerciseForm({
  task,
  onChecked,
}: {
  task: KennzahlenExercise
  onChecked?: (result: PracticeCheckResult) => void
}) {
  const [answer, setAnswer] = useState<KennzahlenAnswer>(emptyKennzahlenAnswer)
  const [result, setResult] = useState<PracticeCheckResult | null>(null)
  const isEuro = KENNZAHL_FORMULAS[task.kennzahl].unit === 'euro'
  function check() {
    const next = evaluateKennzahlenExercise(task, answer)
    setResult(next)
    onChecked?.(next)
  }

  return (
    <section className="panel practice-panel">
      <MiniBalanceCard bilanz={task.bilanz} guv={task.guv} />
      <p className="panel-note">
        {isEuro
          ? 'Ergebnis in Euro, kaufmännisch auf zwei Nachkommastellen, Toleranz ±0,01. Komma oder Punkt sind erlaubt.'
          : 'Ergebnis in Prozent, kaufmännisch auf eine Nachkommastelle, Toleranz ±0,1. Komma oder Punkt sind erlaubt.'}{' '}
        Die Formel wählst du selbst.
      </p>

      <fieldset className="practice-choice-set">
        <legend>Welche Formel gilt?</legend>
        {task.formulaChoices.map((choice) => (
          <label key={choice.id} className="practice-choice">
            <input
              type="radio"
              name={`formula-${task.id}`}
              checked={answer.formulaId === choice.id}
              onChange={() => setAnswer({ ...answer, formulaId: choice.id })}
            />
            <span>{choice.label}</span>
          </label>
        ))}
      </fieldset>

      <label className="form-field">
        <span>{isEuro ? 'Kennzahl in Euro' : 'Kennzahl in Prozent'}</span>
        <input
          aria-label={isEuro ? 'Kennzahl in Euro' : 'Kennzahl in Prozent'}
          inputMode="decimal"
          value={answer.valueInput}
          onChange={(event) => setAnswer({ ...answer, valueInput: event.target.value })}
          placeholder={isEuro ? 'z. B. 63700,00' : 'z. B. 40,5'}
        />
      </label>

      <fieldset className="practice-choice-set">
        <legend>Was bedeutet das Ergebnis?</legend>
        {task.interpretationChoices.map((choice) => (
          <label key={choice.id} className="practice-choice">
            <input
              type="radio"
              name={`interpretation-${task.id}`}
              checked={answer.interpretationId === choice.id}
              onChange={() => setAnswer({ ...answer, interpretationId: choice.id })}
            />
            <span>{choice.label}</span>
          </label>
        ))}
      </fieldset>

      <div className="page-actions-row">
        <button type="button" className="btn btn-primary" onClick={check}>
          Prüfen
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setAnswer(emptyKennzahlenAnswer())
            setResult(null)
          }}
        >
          Zurücksetzen
        </button>
      </div>
      {result ? <PracticeFeedback result={result} /> : null}
    </section>
  )
}
