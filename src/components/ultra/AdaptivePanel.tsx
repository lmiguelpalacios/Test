import { Route } from 'lucide-react'
import { FeatureGate, UpgradeCallout } from '../../entitlements'
import {
  SKILL_LABELS,
  type AdaptiveRecommendation,
  type RecommendResult,
} from '../../ultra/adaptive'

interface AdaptivePanelProps {
  result: RecommendResult | null
  onSelect: (recommendation: AdaptiveRecommendation) => void
}

function AdaptiveBody({
  result,
  onSelect,
}: {
  result: RecommendResult
  onSelect: (recommendation: AdaptiveRecommendation) => void
}) {
  const { summary, recommendations } = result
  if (recommendations.length === 0) return null

  return (
    <section className="panel ultra-adaptive-panel" aria-label="Adaptive Empfehlungen">
      <div className="panel-header">
        <h2 className="panel-title">
          <Route size={18} aria-hidden className="ultra-adaptive-icon" />
          Nächste Aufgabe für dich
        </h2>
        <span className="panel-badge plan-badge plan-badge-ultra">adaptiv</span>
      </div>
      <p className="panel-note">
        {summary.attempts === 0
          ? 'Startvorschläge aus dem Schulkontenrahmen — ohne erfundene Konten.'
          : `Sitzung: ${summary.correct} richtig · ${summary.wrong} mit Fehlern${
              summary.topWeaknesses.length > 0
                ? ` · Fokus ${summary.topWeaknesses
                    .slice(0, 2)
                    .map((skill) => SKILL_LABELS[skill])
                    .join(', ')}`
                : ''
            }.`}
      </p>
      <ul className="ultra-adaptive-list">
        {recommendations.map((item) => (
          <li
            key={`${item.templateId}-${item.preferredVatCase}-${item.priority}`}
            className="ultra-adaptive-item"
          >
            <div className="ultra-adaptive-item-body">
              <p className="ultra-adaptive-label">{item.label}</p>
              <p className="ultra-adaptive-reason">{item.reason}</p>
              {item.focusSkills.length > 0 ? (
                <p className="ultra-adaptive-skills">
                  {item.focusSkills
                    .slice(0, 3)
                    .map((skill) => SKILL_LABELS[skill])
                    .join(' · ')}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              className="btn btn-primary ultra-adaptive-action"
              onClick={() => onSelect(item)}
            >
              Diese üben
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Ultra-gated adaptive next-task panel — Free/Flow see an upgrade callout. */
export function AdaptivePanel({ result, onSelect }: AdaptivePanelProps) {
  if (!result || result.recommendations.length === 0) return null

  return (
    <FeatureGate
      feature="ultra_adaptive"
      fallback={
        <UpgradeCallout
          requiredPlan="ultra"
          compact
          title="Adaptives Lernen nur mit Ultra"
          detail="Nächste Aufgaben aus Diagnose und Fortschritt — nachvollziehbar begründet."
        />
      }
    >
      <AdaptiveBody result={result} onSelect={onSelect} />
    </FeatureGate>
  )
}
