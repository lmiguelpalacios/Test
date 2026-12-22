import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAccounting } from '../../accounting/AccountingContext'
import type { TrainingLine } from '../../abschluss/training/types'
import { bookingLineToJournalLine } from '../../accounting/booking'
import { chartOfAccounts } from '../../data/chart-of-accounts'
import { getLearningTaskById } from '../../data/learning-tasks'
import {
  claimReasonLabel,
  UpgradeCallout,
  useEntitlement,
  type ClaimResult,
} from '../../entitlements'
import {
  EXERCISE_DIFFICULTY_LABELS,
  EXERCISE_TYPE_LABELS,
  getPracticeTask,
  isKlrThemeId,
  keyReadySolutionKind,
  VAT_MODE_LABELS,
} from '../../learning/catalog'
import { evaluateExpectedChoice, evaluateExpectedNumeric } from '../../learning/catalogCheck'
import { statusLabel } from '../../learning/catalogStatus'
import { checkUnifiedBookingTask, isAutoGradable } from '../../learning/unifiedTasks'
import { AccountList, JournalLines, LineEditor } from '../abschluss/training/editors'
import { DemoBanner } from '../DemoBanner'
import { PageHeader } from '../PageHeader'
import { LearningTaskDetail } from '../lernmodus/LearningTaskDetail'
import { PracticeFeedback } from './PracticeFeedback'

function emptyLines(): TrainingLine[] {
  return [
    { accountNumber: '', debitCents: 0, creditCents: 0 },
    { accountNumber: '', debitCents: 0, creditCents: 0 },
    { accountNumber: '', debitCents: 0, creditCents: 0 },
  ]
}

export function UebenTaskPage() {
  const { themeId = '', taskId = '' } = useParams()
  const {
    learning,
    persistWarning,
    recordCatalogAttempt,
    submitLearningAnswer,
  } = useAccounting()
  const { claimCatalogTask, canOpenCatalogTask, hasFullCatalog } = useEntitlement()
  const demoTask = taskId.startsWith('lt-') ? getLearningTaskById(taskId) : undefined
  const task = useMemo(() => getPracticeTask(taskId), [taskId])
  const progress = learning.progress.find((item) => item.taskId === taskId)

  const [lines, setLines] = useState<TrainingLine[]>(emptyLines)
  const [numericInput, setNumericInput] = useState('')
  const [choiceId, setChoiceId] = useState('')
  const [feedback, setFeedback] = useState<string | null>(null)
  const [ok, setOk] = useState<boolean | null>(null)
  const [showSolution, setShowSolution] = useState(false)
  const [choiceResult, setChoiceResult] = useState<ReturnType<typeof evaluateExpectedChoice> | null>(
    null,
  )
  const [numericResult, setNumericResult] = useState<ReturnType<
    typeof evaluateExpectedNumeric
  > | null>(null)
  const [busy, setBusy] = useState(false)
  const [claim, setClaim] = useState<ClaimResult | null>(null)
  const [claimLoading, setClaimLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    if (!task || task.themeId !== themeId) {
      setClaimLoading(false)
      return
    }
    setClaimLoading(true)
    void claimCatalogTask(themeId, taskId).then((result) => {
      if (cancelled) return
      setClaim(result)
      setClaimLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [task, themeId, taskId, claimCatalogTask])

  // Nicht-Buchungs-lt (T-Konten, Bilanz, Fall) behalten den Spezial-Evaluator.
  if (demoTask && demoTask.kind !== 'booking') {
    return <LearningTaskDetail />
  }

  if (!task || task.themeId !== themeId) {
    return <Navigate to={themeId ? `/ueben/themen/${themeId}` : '/ueben'} replace />
  }

  const activeTask = task
  const solutionKind = keyReadySolutionKind(activeTask)
  const autoBooking = isAutoGradable(activeTask) && solutionKind === 'booking'
  const autoNumeric = isAutoGradable(activeTask) && solutionKind === 'numeric'
  const autoChoice = isAutoGradable(activeTask) && solutionKind === 'choice'
  const auto = autoBooking || autoNumeric || autoChoice
  const blocked =
    !hasFullCatalog &&
    !claimLoading &&
    claim != null &&
    !claim.allowed &&
    !canOpenCatalogTask(themeId, taskId)

  async function recordResult(fullyCorrect: boolean) {
    await recordCatalogAttempt(activeTask.id, {
      score: fullyCorrect ? 4 : 0,
      maxPoints: 4,
      fullyCorrect,
    })
  }

  async function onCheck() {
    setBusy(true)
    setFeedback(null)
    setChoiceResult(null)
    setNumericResult(null)
    try {
      if (demoTask && demoTask.kind === 'booking') {
        const result = await submitLearningAnswer(demoTask.id, {
          kind: 'booking_lines',
          lines,
        })
        if (!result.ok || !result.evaluation) {
          setOk(false)
          setFeedback(result.ok ? 'Bewertung fehlgeschlagen.' : result.message)
          return
        }
        setOk(result.evaluation.fullyCorrect)
        setFeedback(result.evaluation.summary)
        if (result.evaluation.fullyCorrect) setShowSolution(true)
        return
      }

      if (autoNumeric && activeTask.expectedNumeric) {
        const result = evaluateExpectedNumeric(
          activeTask.expectedNumeric,
          numericInput,
          activeTask.explanation,
        )
        setNumericResult(result)
        setOk(result.ok)
        setFeedback(result.feedback)
        await recordResult(result.ok)
        if (result.ok) setShowSolution(true)
        return
      }

      if (autoChoice && activeTask.expectedChoice) {
        const result = evaluateExpectedChoice(
          activeTask.expectedChoice,
          choiceId,
          activeTask.explanation,
        )
        setChoiceResult(result)
        setOk(result.ok)
        setFeedback(result.feedback)
        await recordResult(result.ok)
        if (result.ok) setShowSolution(true)
        return
      }

      const result = checkUnifiedBookingTask(activeTask, lines, chartOfAccounts)
      setOk(result.fullyCorrect)
      setFeedback(result.summary + (result.issues.length ? ` ${result.issues.join(' ')}` : ''))
      if (result.autoGradable && result.fullyCorrect != null) {
        await recordCatalogAttempt(activeTask.id, {
          score: result.fullyCorrect ? 4 : 0,
          maxPoints: 4,
          fullyCorrect: result.fullyCorrect,
        })
        if (result.fullyCorrect) setShowSolution(true)
      } else if (!result.autoGradable) {
        await recordCatalogAttempt(activeTask.id, {
          score: 0,
          maxPoints: 0,
          fullyCorrect: false,
          markAttemptOnly: true,
        })
      }
    } finally {
      setBusy(false)
    }
  }

  function resetForm() {
    setLines(emptyLines())
    setNumericInput('')
    setChoiceId('')
    setFeedback(null)
    setOk(null)
    setShowSolution(false)
    setChoiceResult(null)
    setNumericResult(null)
  }

  if (blocked) {
    return (
      <div className="page-stack">
        <DemoBanner detail={persistWarning} />
        <PageHeader
          title={task.title}
          subtitle="Free-Limit erreicht"
          actions={
            <Link to={`/ueben/themen/${themeId}`} className="btn btn-secondary">
              <ArrowLeft size={16} aria-hidden />
              Zum Thema
            </Link>
          }
        />
        <UpgradeCallout
          requiredPlan="flow"
          title="Aufgabe im Free-Tarif gesperrt"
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
      {autoBooking ? <AccountList /> : null}
      <PageHeader
        title={task.title}
        subtitle={
          isKlrThemeId(task.themeId)
            ? `${EXERCISE_DIFFICULTY_LABELS[task.difficulty]} · ${EXERCISE_TYPE_LABELS[task.exerciseType]} · ${statusLabel(task.validationStatus)}`
            : `${EXERCISE_DIFFICULTY_LABELS[task.difficulty]} · ${EXERCISE_TYPE_LABELS[task.exerciseType]} · ${VAT_MODE_LABELS[task.vatMode]} · ${statusLabel(task.validationStatus)}`
        }
        actions={
          <Link to={`/ueben/themen/${themeId}`} className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden />
            Zum Thema
          </Link>
        }
      />

      <section className="surface-block learn-section">
        <p className="learn-prose">{task.prompt}</p>
        {autoBooking ? (
          <p className="panel-note">
            Betragsangabe: {task.amountKind}.{' '}
            {task.vatMode === 'ohne'
              ? 'Ohne Umsatzsteuer — keine Konten 260/480.'
              : 'Mit Umsatzsteuer: Vorsteuer/Umsatzsteuer als eigene Zeilen in derselben Buchung.'}{' '}
            Skonto und Preisnachlässe ebenfalls mehrzeilig.
          </p>
        ) : null}
        {task.sourceRef && !task.sourceRef.startsWith('src/') ? (
          <p className="panel-note">Quelle: {task.sourceRef}</p>
        ) : null}
        {progress ? (
          <p className="panel-note">
            Stand: {progress.completed ? 'abgeschlossen' : 'offen'} ·{' '}
            {progress.attempts} {progress.attempts === 1 ? 'Versuch' : 'Versuche'}
            {progress.bestScore ? ` · beste Punkte ${progress.bestScore}` : ''}
          </p>
        ) : null}
      </section>

      {autoBooking ? (
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Buchungszeilen</h2>
          </div>
          <LineEditor lines={lines} onChange={setLines} />
          <div className="page-actions-row">
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => void onCheck()}
            >
              Prüfen
            </button>
            <button type="button" className="btn btn-secondary" onClick={resetForm}>
              Zurücksetzen / Nochmal
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowSolution((value) => !value)}
            >
              {showSolution ? 'Lösung ausblenden' : 'Musterlösung'}
            </button>
          </div>
          {feedback ? (
            <p className={ok ? 'learn-status-note' : 'panel-note'} role="status">
              {feedback}
            </p>
          ) : null}
          {showSolution ? (
            <JournalLines lines={task.expectedLines.map(bookingLineToJournalLine)} />
          ) : null}
          {showSolution && task.explanation ? (
            <p className="learn-prose">{task.explanation}</p>
          ) : null}
        </section>
      ) : null}

      {autoNumeric && task.expectedNumeric ? (
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Rechenaufgabe</h2>
          </div>
          <label className="form-field">
            <span>Ergebnis ({task.expectedNumeric.unit})</span>
            <input
              aria-label={`Ergebnis in ${task.expectedNumeric.unit}`}
              inputMode="decimal"
              value={numericInput}
              onChange={(event) => setNumericInput(event.target.value)}
              placeholder="z. B. 12.000,00"
            />
          </label>
          <div className="page-actions-row">
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => void onCheck()}
            >
              Prüfen
            </button>
            <button type="button" className="btn btn-secondary" onClick={resetForm}>
              Zurücksetzen / Nochmal
            </button>
          </div>
          {numericResult ? <PracticeFeedback result={numericResult} /> : null}
        </section>
      ) : null}

      {autoChoice && task.expectedChoice ? (
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Multiple-Choice</h2>
          </div>
          <fieldset className="practice-choice-set">
            <legend>Wähle die passende Antwort</legend>
            {task.expectedChoice.options.map((option) => (
              <label key={option.id} className="practice-choice">
                <input
                  type="radio"
                  name={`choice-${task.id}`}
                  checked={choiceId === option.id}
                  onChange={() => setChoiceId(option.id)}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </fieldset>
          <div className="page-actions-row">
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => void onCheck()}
            >
              Prüfen
            </button>
            <button type="button" className="btn btn-secondary" onClick={resetForm}>
              Zurücksetzen / Nochmal
            </button>
          </div>
          {choiceResult ? <PracticeFeedback result={choiceResult} /> : null}
        </section>
      ) : null}

      {!auto ? (
        <section className="panel">
          <p className="learn-prose">
            {task.validationStatus === 'contradictory'
              ? 'Quellen widersprechen sich. Die Aufgabe bleibt sichtbar und wird nicht automatisch bewertet.'
              : 'In den Unterlagen liegt kein widerspruchsfreier Schlüssel. Die Aufgabe wird nicht automatisch bewertet.'}
          </p>
          {task.explanation ? <p className="learn-prose">{task.explanation}</p> : null}
          <div className="page-actions-row">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() =>
                void recordCatalogAttempt(task.id, {
                  score: 0,
                  maxPoints: 0,
                  fullyCorrect: false,
                  markAttemptOnly: true,
                })
              }
            >
              Als gelesen markieren
            </button>
          </div>
        </section>
      ) : null}
    </div>
  )
}
