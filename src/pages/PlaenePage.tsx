import { Check, Minus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { DemoBanner } from '../components/DemoBanner'
import { PageHeader } from '../components/PageHeader'
import { PlanBadge } from '../components/PlanBadge'
import { FeatureGate, UpgradeCallout, useEntitlement } from '../entitlements'
import {
  FEATURE_MATRIX,
  PLAN_ORDER,
  PLANS,
  availabilityLabel,
  formatPlanBillingNote,
  formatPlanPrice,
  type FeatureAvailability,
} from '../plans'

function AvailabilityMark({ value }: { value: FeatureAvailability }) {
  if (value === 'yes') {
    return (
      <span className="plan-matrix-yes" aria-label={availabilityLabel(value)}>
        <Check size={16} aria-hidden />
      </span>
    )
  }
  if (value === 'no') {
    return (
      <span className="plan-matrix-no" aria-label={availabilityLabel(value)}>
        <Minus size={16} aria-hidden />
      </span>
    )
  }
  return (
    <span className={`plan-matrix-tag plan-matrix-tag-${value}`}>
      {availabilityLabel(value)}
    </span>
  )
}

export function PlaenePage() {
  const { planId: currentPlanId, hasFullCatalog } = useEntitlement()

  return (
    <div className="page-stack plans-page">
      <DemoBanner />

      <PageHeader
        title="Pläne"
        subtitle="Free, Flow und Ultra — klar, was jeder Tarif freischaltet."
        actions={<PlanBadge />}
      />

      <section className="plans-intro" aria-labelledby="plans-intro-title">
        <h2 id="plans-intro-title" className="plans-intro-title">
          FiBuFlow für Lernen, Üben und Klasse
        </h2>
        <p className="plans-intro-lead">
          Wähle den Tarif, der zu dir passt. Zahlung und Freischaltung folgen in
          einem späteren Schritt — hier siehst du Preise und Leistungen.
        </p>
      </section>

      <section className="plans-grid" aria-label="Tarife">
        {PLAN_ORDER.map((id) => {
          const plan = PLANS[id]
          const isCurrent = id === currentPlanId
          return (
            <article
              key={plan.id}
              className={`plan-card${plan.highlighted ? ' plan-card-highlight' : ''}${
                isCurrent ? ' plan-card-current' : ''
              }`}
            >
              <header className="plan-card-header">
                <div className="plan-card-labels">
                  <h3 className="plan-card-name">{plan.label}</h3>
                  {plan.highlighted ? (
                    <span className="plan-card-pill">Empfohlen</span>
                  ) : null}
                  {isCurrent ? (
                    <span className="plan-card-pill plan-card-pill-muted">
                      Aktuell
                    </span>
                  ) : null}
                </div>
                <p className="plan-card-price">
                  <span className="plan-card-amount">{formatPlanPrice(plan)}</span>
                  <span className="plan-card-billing">
                    {formatPlanBillingNote(plan)}
                  </span>
                </p>
                <p className="plan-card-tagline">{plan.tagline}</p>
              </header>

              <ul className="plan-card-points">
                {FEATURE_MATRIX.filter(
                  (row) => row.availability[id] !== 'no',
                )
                  .slice(0, 4)
                  .map((row) => (
                    <li key={row.id}>
                      <Check size={15} aria-hidden className="plan-point-icon" />
                      <span>
                        {row.label}
                        {row.availability[id] === 'limited'
                          ? ' — eine Aufgabe pro Kategorie'
                          : row.availability[id] === 'school'
                            ? ' — mit Schul-Sitz'
                            : null}
                      </span>
                    </li>
                  ))}
              </ul>

              <p className="plan-card-cta-note">
                {isCurrent
                  ? hasFullCatalog
                    ? 'Dein aktueller Tarif — voller Katalog freigeschaltet.'
                    : 'Dein aktueller Tarif — eine Aufgabe pro Themenkategorie.'
                  : 'Checkout folgt mit Stripe — noch keine Zahlung.'}
              </p>
              <button
                type="button"
                className={`btn ${plan.highlighted ? 'btn-primary' : 'btn-secondary'} plan-card-cta`}
                disabled
                title="Checkout kommt mit Stripe (späterer PR)"
              >
                {isCurrent ? 'Aktueller Plan' : `${plan.label} wählen`}
              </button>
            </article>
          )
        })}
      </section>

      <section className="panel plans-matrix-panel" aria-labelledby="plans-matrix-title">
        <header className="panel-header">
          <h2 id="plans-matrix-title" className="panel-title">
            Leistungsübersicht
          </h2>
        </header>
        <div className="plans-matrix-wrap">
          <table className="plans-matrix">
            <thead>
              <tr>
                <th scope="col">Leistung</th>
                {PLAN_ORDER.map((id) => (
                  <th key={id} scope="col">
                    {PLANS[id].label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {FEATURE_MATRIX.map((row) => (
                <tr key={row.id}>
                  <th scope="row">
                    <span className="plans-matrix-feature">{row.label}</span>
                    {row.description ? (
                      <span className="plans-matrix-desc">{row.description}</span>
                    ) : null}
                  </th>
                  {PLAN_ORDER.map((id) => (
                    <td key={id}>
                      <AvailabilityMark value={row.availability[id]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="panel-footnote">
          Free begrenzt den Katalog auf eine geöffnete Aufgabe pro Themenkategorie
          (clientseitig und per RPC, sobald die Migration auf handels angewendet
          ist). Ultra-Funktionen (Generator, Diagnose, Hinweise, adaptiv) sind
          nur in Ultra vorgesehen.
        </p>
      </section>

      <FeatureGate
        feature="ultra_generator"
        fallback={
          <UpgradeCallout
            requiredPlan="ultra"
            title="Ultra-Coaching noch gesperrt"
            detail="Generator, Diagnose, Hinweise und adaptives Lernen erscheinen hier, sobald Ultra freigeschaltet ist."
          />
        }
      >
        <p className="panel-note" role="status">
          Ultra-Coaching ist für deinen Tarif freigeschaltet.
        </p>
      </FeatureGate>

      <p className="plans-back">
        <Link to="/einstellungen" className="text-link">
          Zurück zu Einstellungen
        </Link>
      </p>
    </div>
  )
}
