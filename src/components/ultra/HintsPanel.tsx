import { useEffect, useMemo, useState } from 'react'
import { Lightbulb } from 'lucide-react'
import { bookingLineToJournalLine } from '../../accounting/booking'
import { FeatureGate, UpgradeCallout } from '../../entitlements'
import {
  buildProgressiveHints,
  type BuildHintsInput,
  type HintLevel,
  type ProgressiveHints,
} from '../../ultra/hints'
import { JournalLines } from '../abschluss/training/editors'

interface HintsPanelProps {
  /** When null, the panel is hidden (e.g. before first failed check). */
  input: BuildHintsInput | null
  /** Bumps when the exercise regenerates so reveal level resets. */
  resetKey?: string | number
}

function HintsBody({
  hints,
  resetKey,
}: {
  hints: ProgressiveHints
  resetKey?: string | number
}) {
  const [viewLevel, setViewLevel] = useState<HintLevel>(1)
  const [maxUnlocked, setMaxUnlocked] = useState<HintLevel>(1)

  useEffect(() => {
    setViewLevel(1)
    setMaxUnlocked(1)
  }, [resetKey])

  function unlockTo(level: HintLevel) {
    setMaxUnlocked((prev) => (level > prev ? level : prev))
    setViewLevel(level)
  }

  const step = hints.levels[viewLevel]
  const solution = viewLevel === 3 ? hints.levels[3].solution : null

  return (
    <section className="panel ultra-hints-panel" aria-label="Progressive Hinweise">
      <div className="panel-header">
        <h2 className="panel-title">
          <Lightbulb size={18} aria-hidden className="ultra-hints-icon" />
          Hinweise
        </h2>
        <span className="panel-badge plan-badge plan-badge-ultra">
          Stufe {viewLevel}/3
        </span>
      </div>
      <p className="panel-note">
        Drei Stufen: kleiner Hinweis → konkrete Hilfe → vollständige Lösung mit
        Erklärung. Stufe 1 verrät den Schlüssel nicht.
      </p>

      <div className="ultra-hints-steps" role="tablist" aria-label="Hinweisstufe">
        {([1, 2, 3] as const).map((level) => (
          <button
            key={level}
            type="button"
            role="tab"
            aria-selected={viewLevel === level}
            className={
              viewLevel === level
                ? 'btn btn-primary ultra-hints-step-btn'
                : 'btn btn-secondary ultra-hints-step-btn'
            }
            onClick={() => {
              if (level <= maxUnlocked) setViewLevel(level)
            }}
            disabled={level > maxUnlocked}
          >
            {level === 1 ? '1 · Hinweis' : level === 2 ? '2 · Konkret' : '3 · Lösung'}
          </button>
        ))}
      </div>

      <article className={`ultra-hints-card ultra-hints-level-${viewLevel}`}>
        <h3 className="ultra-hints-card-title">{step.title}</h3>
        <p className="ultra-hints-card-body">{step.body}</p>
        {step.bullets.length > 0 ? (
          <ul className="ultra-hints-bullets">
            {step.bullets.map((bullet) => (
              <li key={bullet}>{bullet}</li>
            ))}
          </ul>
        ) : null}
      </article>

      {solution ? (
        <div className="ultra-hints-solution">
          <p className="panel-note">{solution.summary}</p>
          <JournalLines
            lines={solution.lines.map((item) =>
              bookingLineToJournalLine({
                accountNumber: item.accountNumber,
                side: item.side,
                amountCents: item.amountCents,
              }),
            )}
          />
          <ul className="ultra-hints-explanations">
            {solution.lines.map((item) => (
              <li key={`${item.accountNumber}-${item.side}-${item.amountCents}`}>
                {item.explanation}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {maxUnlocked < 3 ? (
        <div className="page-actions-row ultra-hints-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() =>
              unlockTo(maxUnlocked === 1 ? 2 : 3)
            }
          >
            {maxUnlocked === 1
              ? 'Konkrete Hilfe zeigen'
              : 'Vollständige Lösung zeigen'}
          </button>
        </div>
      ) : null}
    </section>
  )
}

/** Ultra-gated progressive hints — Free/Flow see an upgrade callout. */
export function HintsPanel({ input, resetKey }: HintsPanelProps) {
  const hints = useMemo(
    () => (input ? buildProgressiveHints(input) : null),
    [input],
  )

  if (!input || !hints) return null

  return (
    <FeatureGate
      feature="ultra_hints"
      fallback={
        <UpgradeCallout
          requiredPlan="ultra"
          compact
          title="Hinweise nur mit Ultra"
          detail="Drei Stufen vom kleinen Tipp bis zur vollständigen Lösung — ohne den Schlüssel in Stufe 1 zu verraten."
        />
      }
    >
      <HintsBody hints={hints} resetKey={resetKey ?? input.exerciseTitle} />
    </FeatureGate>
  )
}
