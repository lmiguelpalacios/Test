import { FeatureGate, UpgradeCallout } from '../../entitlements'
import {
  diagnosisKindLabel,
  type DiagnosisResult,
} from '../../ultra/diagnosis'

interface DiagnosisPanelProps {
  diagnosis: DiagnosisResult | null
}

function DiagnosisBody({ diagnosis }: { diagnosis: DiagnosisResult }) {
  return (
    <section className="panel ultra-diagnosis-panel" aria-label="Fehlerdiagnose">
      <div className="panel-header">
        <h2 className="panel-title">Fehlerdiagnose</h2>
        <span className="panel-badge plan-badge plan-badge-ultra">
          {diagnosis.score}/{diagnosis.maxPoints}
        </span>
      </div>
      <p className="panel-note">{diagnosis.summary}</p>
      <ul className="ultra-diagnosis-list">
        {diagnosis.findings.map((item, index) => (
          <li
            key={`${item.kind}-${item.actualIndex ?? 'x'}-${item.expectedIndex ?? 'y'}-${index}`}
            className={`ultra-diagnosis-item ultra-diagnosis-${item.kind}`}
          >
            <span className="ultra-diagnosis-kind">
              {diagnosisKindLabel(item.kind)}
            </span>
            <span className="ultra-diagnosis-message">{item.message}</span>
            {item.maxPoints > 0 ? (
              <span className="ultra-diagnosis-points">
                {item.points}/{item.maxPoints}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Ultra-gated diagnosis panel — Free/Flow see an upgrade callout instead. */
export function DiagnosisPanel({ diagnosis }: DiagnosisPanelProps) {
  if (!diagnosis) return null

  return (
    <FeatureGate
      feature="ultra_diagnosis"
      fallback={
        <UpgradeCallout
          requiredPlan="ultra"
          compact
          title="Diagnose nur mit Ultra"
          detail="Warum Soll, Haben, Konto oder USt nicht passt — strukturiert und ohne Rätselraten."
        />
      }
    >
      <DiagnosisBody diagnosis={diagnosis} />
    </FeatureGate>
  )
}
