import { useMemo, useState } from 'react'
import { chartOfAccounts } from '../../data/chart-of-accounts'
import {
  BILANZ_BUCKET_LABELS,
  BILANZ_CHANGE_LABELS,
  emptyAbschlussAnswer,
  evaluateAbschlussExercise,
  type AbschlussAnswer,
  type AbschlussExercise,
  type BilanzBucket,
  type BilanzChangeType,
} from '../../learning/abschlussExercises'
import { formatEuroFromCents } from '../../learning/practiceNumbers'
import type { PracticeCheckResult } from '../../learning/practiceCheck'
import type { TrainingLine } from '../../abschluss/training/types'
import { CentsInput } from '../abschluss/CentsInput'
import { LineEditor } from '../abschluss/training/editors'
import { PracticeFeedback } from './PracticeFeedback'

function emptyLines(count: number): TrainingLine[] {
  return Array.from({ length: Math.max(count, 2) }, () => ({
    accountNumber: '',
    debitCents: 0,
    creditCents: 0,
  }))
}

function accountName(number: string): string {
  const account = chartOfAccounts.find((item) => item.number === number)
  return account ? `${account.number} ${account.name}` : number
}

export function AbschlussExerciseForm({
  task,
  onChecked,
}: {
  task: AbschlussExercise
  onChecked?: (result: PracticeCheckResult) => void
}) {
  const [answer, setAnswer] = useState<AbschlussAnswer>(() => emptyAbschlussAnswer(task))
  const [lines, setLines] = useState<TrainingLine[]>(() =>
    emptyLines(task.kind === 'close_accounts' ? task.expectedLines.length : 2),
  )
  const [result, setResult] = useState<PracticeCheckResult | null>(null)

  const buckets = useMemo(
    () => Object.entries(BILANZ_BUCKET_LABELS) as [BilanzBucket, string][],
    [],
  )
  const changes = useMemo(
    () => Object.entries(BILANZ_CHANGE_LABELS) as [BilanzChangeType, string][],
    [],
  )

  function check() {
    const payload: AbschlussAnswer =
      task.kind === 'close_accounts'
        ? {
            kind: 'close_accounts',
            lines: lines.filter(
              (line) => line.accountNumber || line.debitCents > 0 || line.creditCents > 0,
            ),
          }
        : answer
    const next = evaluateAbschlussExercise(task, payload)
    setResult(next)
    onChecked?.(next)
  }

  function reset() {
    setAnswer(emptyAbschlussAnswer(task))
    setLines(emptyLines(task.kind === 'close_accounts' ? task.expectedLines.length : 2))
    setResult(null)
  }

  return (
    <section className="panel practice-panel">
      {task.kind === 'close_accounts' ? (
        <>
          <div className="panel-header">
            <h2 className="panel-title">Schlussbestände</h2>
          </div>
          <ul className="practice-balance-list">
            {task.balances.map((item) => (
              <li key={item.accountNumber}>
                {accountName(item.accountNumber)} · {item.side === 'soll' ? 'Soll' : 'Haben'}{' '}
                {formatEuroFromCents(item.amountCents)} €
              </li>
            ))}
          </ul>
          <div className="panel-header">
            <h2 className="panel-title">Abschlussbuchungen</h2>
          </div>
          <LineEditor lines={lines} onChange={setLines} />
        </>
      ) : null}

      {task.kind === 'guv' && answer.kind === 'guv' ? (
        <div className="practice-stack">
          {task.positions.map((position) => (
            <label key={position.accountNumber} className="form-field">
              <span>
                {accountName(position.accountNumber)} ·{' '}
                {formatEuroFromCents(position.amountCents)} €
              </span>
              <select
                aria-label={`Zuordnung ${position.accountNumber}`}
                value={answer.assignments[position.accountNumber] ?? ''}
                onChange={(event) =>
                  setAnswer({
                    ...answer,
                    assignments: {
                      ...answer.assignments,
                      [position.accountNumber]: event.target.value as 'ertrag' | 'aufwand' | '',
                    },
                  })
                }
              >
                <option value="">Bitte wählen</option>
                <option value="ertrag">Ertrag</option>
                <option value="aufwand">Aufwand</option>
              </select>
            </label>
          ))}
          <label className="form-field">
            <span>Summe Erträge</span>
            <CentsInput
              aria-label="Summe Erträge"
              allowNegative={false}
              valueCents={answer.ertragCents}
              onChange={(ertragCents) => setAnswer({ ...answer, ertragCents })}
            />
          </label>
          <label className="form-field">
            <span>Summe Aufwendungen</span>
            <CentsInput
              aria-label="Summe Aufwendungen"
              allowNegative={false}
              valueCents={answer.aufwandCents}
              onChange={(aufwandCents) => setAnswer({ ...answer, aufwandCents })}
            />
          </label>
          <label className="form-field">
            <span>Ergebnisart</span>
            <select
              aria-label="Ergebnisart"
              value={answer.resultKind}
              onChange={(event) =>
                setAnswer({
                  ...answer,
                  resultKind: event.target.value as 'gewinn' | 'verlust' | '',
                })
              }
            >
              <option value="">Bitte wählen</option>
              <option value="gewinn">Jahresüberschuss / Gewinn</option>
              <option value="verlust">Jahresfehlbetrag / Verlust</option>
            </select>
          </label>
          <label className="form-field">
            <span>Ergebnisbetrag</span>
            <CentsInput
              aria-label="Ergebnisbetrag"
              allowNegative={false}
              valueCents={answer.resultCents}
              onChange={(resultCents) => setAnswer({ ...answer, resultCents })}
            />
          </label>
          <label className="form-field">
            <span>Abschluss Sollkonto</span>
            <input
              aria-label="Abschluss Sollkonto"
              value={answer.closingSoll}
              onChange={(event) => setAnswer({ ...answer, closingSoll: event.target.value.trim() })}
            />
          </label>
          <label className="form-field">
            <span>Abschluss Habenkonto</span>
            <input
              aria-label="Abschluss Habenkonto"
              value={answer.closingHaben}
              onChange={(event) => setAnswer({ ...answer, closingHaben: event.target.value.trim() })}
            />
          </label>
        </div>
      ) : null}

      {task.kind === 'classify' && answer.kind === 'classify' ? (
        <div className="practice-stack">
          {task.positions.map((position) => (
            <label key={position.id} className="form-field">
              <span>
                {accountName(position.accountNumber)} ·{' '}
                {formatEuroFromCents(position.amountCents)} €
              </span>
              <select
                aria-label={`Gruppe ${position.accountNumber}`}
                value={answer.assignments[position.id] ?? ''}
                onChange={(event) =>
                  setAnswer({
                    ...answer,
                    assignments: {
                      ...answer.assignments,
                      [position.id]: event.target.value as BilanzBucket | '',
                    },
                  })
                }
              >
                <option value="">Bitte wählen</option>
                {buckets.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      ) : null}

      {task.kind === 'equation' && answer.kind === 'equation' ? (
        <div className="practice-stack">
          <p className="learn-prose">
            Aktiva:{' '}
            {task.aktiva
              .map(
                (item) =>
                  `${accountName(item.accountNumber)} ${formatEuroFromCents(item.amountCents)} €`,
              )
              .join(' · ')}
          </p>
          <p className="learn-prose">
            Bekannte Passiva:{' '}
            {task.passivaKnown
              .map(
                (item) =>
                  `${accountName(item.accountNumber)} ${formatEuroFromCents(item.amountCents)} €`,
              )
              .join(' · ')}
          </p>
          <label className="form-field">
            <span>Fehlendes Eigenkapital 300</span>
            <CentsInput
              aria-label="Fehlendes Eigenkapital"
              allowNegative={false}
              valueCents={answer.missingCents}
              onChange={(missingCents) => setAnswer({ ...answer, missingCents })}
            />
          </label>
          <label className="form-field">
            <span>Summe Aktiva</span>
            <CentsInput
              aria-label="Summe Aktiva"
              allowNegative={false}
              valueCents={answer.aktivaCents}
              onChange={(aktivaCents) => setAnswer({ ...answer, aktivaCents })}
            />
          </label>
          <label className="form-field">
            <span>Summe Passiva</span>
            <CentsInput
              aria-label="Summe Passiva"
              allowNegative={false}
              valueCents={answer.passivaCents}
              onChange={(passivaCents) => setAnswer({ ...answer, passivaCents })}
            />
          </label>
        </div>
      ) : null}

      {task.kind === 'change' && answer.kind === 'change' ? (
        <div className="practice-stack">
          {task.cases.map((item) => (
            <label key={item.id} className="form-field">
              <span>{item.text}</span>
              <select
                aria-label={`Bilanzveränderung ${item.id}`}
                value={answer.answers[item.id] ?? ''}
                onChange={(event) =>
                  setAnswer({
                    ...answer,
                    answers: {
                      ...answer.answers,
                      [item.id]: event.target.value as BilanzChangeType | '',
                    },
                  })
                }
              >
                <option value="">Bitte wählen</option>
                {changes.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      ) : null}

      <div className="page-actions-row">
        <button type="button" className="btn btn-primary" onClick={check}>
          Prüfen
        </button>
        <button type="button" className="btn btn-secondary" onClick={reset}>
          Zurücksetzen
        </button>
      </div>
      {result ? <PracticeFeedback result={result} /> : null}
    </section>
  )
}
