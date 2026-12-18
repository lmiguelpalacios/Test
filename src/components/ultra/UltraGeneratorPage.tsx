import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, RefreshCw, Sparkles } from 'lucide-react'
import type { TrainingLine } from '../../abschluss/training/types'
import { bookingLineToJournalLine, sameBookingLineSet } from '../../accounting/booking'
import { validateBookingLines } from '../../accounting/booking'
import { chartOfAccounts } from '../../data/chart-of-accounts'
import { FeatureGate, UpgradeCallout, useEntitlement } from '../../entitlements'
import {
  buildAttempt,
  emptySession,
  recommendNextTasks,
  recommendationToGeneratorOptions,
  recordAttempt,
  type AdaptiveRecommendation,
  type AdaptiveSession,
  type RecommendResult,
} from '../../ultra/adaptive'
import {
  generateValidatedExercise,
  GENERATOR_AMOUNT_LABELS,
  GENERATOR_VAT_LABELS,
  listGeneratorTemplates,
  type GeneratedExercise,
  type GeneratorOptions,
  type GeneratorVatCase,
} from '../../ultra/generator'
import {
  diagnoseBookingLines,
  type DiagnosisResult,
} from '../../ultra/diagnosis'
import type { BuildHintsInput } from '../../ultra/hints'
import { AccountList, JournalLines, LineEditor } from '../abschluss/training/editors'
import { DemoBanner } from '../DemoBanner'
import { PageHeader } from '../PageHeader'
import { useAccounting } from '../../accounting/AccountingContext'
import { AdaptivePanel } from './AdaptivePanel'
import { DiagnosisPanel } from './DiagnosisPanel'
import { HintsPanel } from './HintsPanel'

function emptyLines(): TrainingLine[] {
  return [
    { accountNumber: '', debitCents: 0, creditCents: 0 },
    { accountNumber: '', debitCents: 0, creditCents: 0 },
    { accountNumber: '', debitCents: 0, creditCents: 0 },
  ]
}

function GeneratorWorkspace() {
  const { persistWarning } = useAccounting()
  const { planId } = useEntitlement()
  const templates = useMemo(() => listGeneratorTemplates(), [])
  const [vatFilter, setVatFilter] = useState<GeneratorVatCase | 'alle'>('alle')
  const [exercise, setExercise] = useState<GeneratedExercise | null>(null)
  const [genError, setGenError] = useState<string | null>(null)
  const [lines, setLines] = useState<TrainingLine[]>(emptyLines)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [ok, setOk] = useState<boolean | null>(null)
  const [showSolution, setShowSolution] = useState(false)
  const [diagnosis, setDiagnosis] = useState<DiagnosisResult | null>(null)
  const [hintsInput, setHintsInput] = useState<BuildHintsInput | null>(null)
  const [hintsResetKey, setHintsResetKey] = useState(0)
  const [session, setSession] = useState<AdaptiveSession>(() => emptySession())
  const [adaptive, setAdaptive] = useState<RecommendResult | null>(null)

  function resetExerciseUi() {
    setGenError(null)
    setFeedback(null)
    setOk(null)
    setShowSolution(false)
    setDiagnosis(null)
    setHintsInput(null)
    setHintsResetKey(0)
    setLines(emptyLines())
  }

  function runGenerate(options: GeneratorOptions = {}) {
    resetExerciseUi()
    const merged: GeneratorOptions =
      options.templateId || options.vatCase
        ? options
        : vatFilter === 'alle'
          ? {}
          : { vatCase: vatFilter }
    const result = generateValidatedExercise(merged)
    if (!result.ok) {
      setExercise(null)
      setGenError(result.issues.join(' ') || result.reason)
      return
    }
    setExercise(result.exercise)
  }

  function onGenerate() {
    runGenerate()
  }

  function onAdaptiveSelect(recommendation: AdaptiveRecommendation) {
    const options = recommendationToGeneratorOptions(recommendation)
    if (!options) {
      setGenError('Empfohlene Vorlage ist nicht verfügbar.')
      return
    }
    runGenerate(options)
  }

  function onCheck() {
    if (!exercise) return
    const booking = validateBookingLines(lines, chartOfAccounts)
    if (!booking.ok) {
      setOk(false)
      setDiagnosis(null)
      setHintsInput(null)
      setFeedback(booking.issues.map((issue) => issue.message).join(' '))
      return
    }
    const match = sameBookingLineSet(booking.bookingLines, exercise.expectedLines)
    setOk(match)
    const vatCase: GeneratorVatCase =
      exercise.vatMode === 'mit' ? 'mit' : 'ohne'

    if (match) {
      setDiagnosis(null)
      setHintsInput(null)
      setFeedback(
        'Richtig — die Zeilen entsprechen dem generierten Schlüssel (Konto, Betrag, Soll/Haben).',
      )
      setShowSolution(true)
      const nextSession = recordAttempt(
        session,
        buildAttempt({
          templateId: exercise.templateId,
          vatCase,
          correct: true,
        }),
      )
      setSession(nextSession)
      setAdaptive(
        recommendNextTasks({
          session: nextSession,
          lastTemplateId: exercise.templateId,
          lastVatCase: vatCase,
        }),
      )
      return
    }
    const context = {
      netCents: exercise.netCents,
      vatRate: exercise.vatRate,
      amountKind: exercise.amountKind,
      relevantAccounts: exercise.relevantAccounts,
    }
    const next = diagnoseBookingLines({
      actual: booking.bookingLines,
      expected: exercise.expectedLines,
      context,
    })
    setDiagnosis(next)
    setHintsInput({
      diagnosis: next,
      expected: exercise.expectedLines,
      context,
      exerciseTitle: exercise.title,
    })
    setHintsResetKey((value) => value + 1)
    setFeedback(next.summary)
    const nextSession = recordAttempt(
      session,
      buildAttempt({
        templateId: exercise.templateId,
        vatCase,
        correct: false,
        diagnosisKinds: next.findings.map((item) => item.kind),
        relevantAccounts: exercise.relevantAccounts,
      }),
    )
    setSession(nextSession)
    setAdaptive(
      recommendNextTasks({
        session: nextSession,
        lastDiagnosis: next,
        lastTemplateId: exercise.templateId,
        lastVatCase: vatCase,
      }),
    )
  }

  return (
    <div className="page-stack">
      <DemoBanner detail={persistWarning} />
      <AccountList />
      <PageHeader
        title="Ultra-Generator"
        subtitle="Dynamische Buchungsübungen aus dem Schulkontenrahmen"
        actions={
          <Link to="/ueben" className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden />
            Zum Üben
          </Link>
        }
      />

      <section className="panel ultra-generator-panel">
        <div className="panel-header">
          <h2 className="panel-title">Neue Aufgabe erzeugen</h2>
          <span className="panel-badge plan-badge plan-badge-ultra">{planId}</span>
        </div>
        <p className="panel-note">
          Vorlagen nutzen nur Konten aus dem Schulkontenrahmen Industrie. Fälle mit
          Umsatzsteuerbuchung und Fälle, in denen die Umsatzsteuerbuchung nicht
          berücksichtigt wird, sind getrennt. Jeder Fall wird mit der
          Phase-1-Buchungsprüfung validiert, bevor er erscheint. {templates.length}{' '}
          Vorlagen verfügbar.
        </p>
        <div className="sales-toolbar ultra-generator-controls">
          <label className="form-field">
            <span>Umsatzsteuer</span>
            <select
              value={vatFilter}
              onChange={(event) =>
                setVatFilter(event.target.value as GeneratorVatCase | 'alle')
              }
            >
              <option value="alle">Alle Fälle</option>
              <option value="ohne">Umsatzsteuerbuchung nicht berücksichtigt</option>
              <option value="mit">Mit Umsatzsteuerbuchung (19 %)</option>
            </select>
          </label>
          <button type="button" className="btn btn-primary" onClick={onGenerate}>
            <Sparkles size={16} aria-hidden />
            Aufgabe erzeugen
          </button>
        </div>
        {genError ? (
          <p className="panel-note" role="alert">
            {genError}
          </p>
        ) : null}
      </section>

      {exercise ? (
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">{exercise.title}</h2>
            <span className="panel-badge">
              {GENERATOR_VAT_LABELS[exercise.vatMode]}
              {exercise.vatRate > 0 ? ` · ${exercise.vatRate} %` : ''}
            </span>
          </div>
          <p className="learn-prose">{exercise.prompt}</p>
          <p className="panel-note">
            Betragsangabe: {GENERATOR_AMOUNT_LABELS[exercise.amountKind]}. Relevante Konten:{' '}
            {exercise.relevantAccounts.join(', ')}. {exercise.sourceNote}
          </p>
          <LineEditor lines={lines} onChange={setLines} />
          <div className="page-actions-row">
            <button type="button" className="btn btn-primary" onClick={onCheck}>
              Prüfen
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setLines(emptyLines())
                setFeedback(null)
                setOk(null)
                setShowSolution(false)
                setDiagnosis(null)
                setHintsInput(null)
              }}
            >
              Zurücksetzen
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowSolution((value) => !value)}
            >
              {showSolution ? 'Lösung ausblenden' : 'Musterlösung'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={onGenerate}>
              <RefreshCw size={16} aria-hidden />
              Nächste Aufgabe
            </button>
          </div>
          {feedback ? (
            <p className={ok ? 'learn-status-note' : 'panel-note'} role="status">
              {feedback}
            </p>
          ) : null}
          <DiagnosisPanel diagnosis={diagnosis} />
          <HintsPanel input={hintsInput} resetKey={hintsResetKey} />
          <AdaptivePanel result={adaptive} onSelect={onAdaptiveSelect} />
          {showSolution ? (
            <JournalLines
              lines={exercise.expectedLines.map(bookingLineToJournalLine)}
            />
          ) : null}
        </section>
      ) : null}

      {!exercise && adaptive ? (
        <AdaptivePanel result={adaptive} onSelect={onAdaptiveSelect} />
      ) : null}
    </div>
  )
}

function GeneratorLocked() {
  const { persistWarning } = useAccounting()
  return (
    <div className="page-stack">
      <DemoBanner detail={persistWarning} />
      <PageHeader
        title="Ultra-Generator"
        subtitle="Dynamische Buchungsübungen — nur in Ultra"
        actions={
          <Link to="/ueben" className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden />
            Zum Üben
          </Link>
        }
      />
      <UpgradeCallout
        requiredPlan="ultra"
        title="Generator nur mit Ultra"
        detail="Free und Flow behalten den Katalog. Der Aufgaben-Generator, Diagnose, Hinweise und adaptives Lernen sind Ultra."
      />
      <p className="panel-note">
        <Link to="/plaene" className="text-link">
          Pläne vergleichen und Ultra freischalten
        </Link>
      </p>
    </div>
  )
}

export function UltraGeneratorPage() {
  return (
    <FeatureGate feature="ultra_generator" fallback={<GeneratorLocked />}>
      <GeneratorWorkspace />
    </FeatureGate>
  )
}
