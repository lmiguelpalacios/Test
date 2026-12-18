import { useEffect, useState } from 'react'
import { Check, Minus } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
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
  type PlanId,
} from '../plans'
import {
  createCheckoutSession,
  createPortalSession,
  fetchStripeConfig,
  type StripeCheckoutPlanId,
  type StripeConfigResponse,
} from '../stripe'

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

function ctaLabel(options: {
  planId: PlanId
  isCurrent: boolean
  checkoutAvailable: boolean
  online: boolean
}): string {
  if (options.isCurrent) return 'Aktueller Plan'
  if (options.planId === 'free') return 'Free ist Standard'
  if (!options.online) return `${PLANS[options.planId].label} — nur online`
  if (!options.checkoutAvailable) return `${PLANS[options.planId].label} (Demo)`
  return `${PLANS[options.planId].label} wählen`
}

export function PlaenePage() {
  const { planId: currentPlanId, hasFullCatalog, refresh } = useEntitlement()
  const { mode, session, user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [stripeConfig, setStripeConfig] = useState<StripeConfigResponse | null>(
    null,
  )
  const [busyPlan, setBusyPlan] = useState<StripeCheckoutPlanId | null>(null)
  const [portalBusy, setPortalBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [statusNote, setStatusNote] = useState<string | null>(null)

  const online = mode === 'supabase' && Boolean(user && session?.access_token)
  const checkoutAvailable = Boolean(stripeConfig?.available)

  useEffect(() => {
    const controller = new AbortController()
    void fetchStripeConfig(controller.signal).then(setStripeConfig)
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const checkout = searchParams.get('checkout')
    if (!checkout) return
    if (checkout === 'success') {
      setStatusNote(
        'Zahlung bei Stripe ok — Plan erscheint, sobald der Webhook `user_entitlements` schreiben kann (handels-Migrationen nötig). Kurz warten, dann Seite neu laden.',
      )
      void refresh()
      // Second refresh after Stripe → Preview webhook latency.
      window.setTimeout(() => {
        void refresh()
      }, 2500)
    } else if (checkout === 'cancel') {
      setStatusNote('Checkout abgebrochen — es wurde nichts berechnet.')
    }
    const next = new URLSearchParams(searchParams)
    next.delete('checkout')
    next.delete('plan')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams, refresh])

  async function startCheckout(planId: StripeCheckoutPlanId) {
    setActionError(null)
    if (!online || !session?.access_token) {
      setActionError('Checkout braucht eine Online-Anmeldung (handels).')
      return
    }
    if (!checkoutAvailable) {
      setActionError(
        'Stripe Checkout ist hier nicht konfiguriert (Preview/Demo ohne Secrets).',
      )
      return
    }
    setBusyPlan(planId)
    const result = await createCheckoutSession({
      planId,
      accessToken: session.access_token,
      successUrl: `${window.location.origin}/plaene?checkout=success&plan=${planId}`,
      cancelUrl: `${window.location.origin}/plaene?checkout=cancel`,
    })
    setBusyPlan(null)
    if (!result.ok) {
      setActionError(result.error)
      return
    }
    window.location.assign(result.url)
  }

  async function openPortal() {
    setActionError(null)
    if (!online || !session?.access_token) {
      setActionError('Kundenportal braucht eine Online-Anmeldung.')
      return
    }
    if (!checkoutAvailable) {
      setActionError('Kundenportal ist hier nicht konfiguriert (Demo).')
      return
    }
    setPortalBusy(true)
    const result = await createPortalSession({
      accessToken: session.access_token,
      returnUrl: `${window.location.origin}/plaene`,
    })
    setPortalBusy(false)
    if (!result.ok) {
      setActionError(result.error)
      return
    }
    window.location.assign(result.url)
  }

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
          Flow einmalig, Ultra monatlich — Checkout über Stripe Testmodus.
          Online-Anmeldung (handels) nötig; die Stripe-Checkout-Preview-Branch
          kann Online sein, andere Previews bleiben Demo.
        </p>
      </section>

      {statusNote ? (
        <p className="panel-note" role="status">
          {statusNote}
        </p>
      ) : null}
      {actionError ? (
        <p className="panel-note plans-action-error" role="alert">
          {actionError}
        </p>
      ) : null}

      <section className="plans-grid" aria-label="Tarife">
        {PLAN_ORDER.map((id) => {
          const plan = PLANS[id]
          const isCurrent = id === currentPlanId
          const paid = id === 'flow' || id === 'ultra'
          const canCheckout =
            paid && online && checkoutAvailable && !isCurrent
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
                  : !online
                    ? 'Checkout nur im Online-Modus (angemeldet).'
                    : !checkoutAvailable
                      ? 'Stripe-Secrets fehlen — Preview/Demo ohne Zahlung.'
                      : 'Weiterleitung zu Stripe Checkout (Testmodus).'}
              </p>
              <button
                type="button"
                className={`btn ${plan.highlighted ? 'btn-primary' : 'btn-secondary'} plan-card-cta`}
                disabled={!canCheckout || busyPlan !== null || isCurrent}
                title={
                  canCheckout
                    ? `Stripe Checkout für ${plan.label} (Test)`
                    : 'Checkout nicht verfügbar in diesem Kontext'
                }
                onClick={() => {
                  if (id === 'flow' || id === 'ultra') {
                    void startCheckout(id)
                  }
                }}
              >
                {busyPlan === id
                  ? 'Weiterleitung…'
                  : ctaLabel({
                      planId: id,
                      isCurrent,
                      checkoutAvailable,
                      online,
                    })}
              </button>
            </article>
          )
        })}
      </section>

      <section className="panel" aria-labelledby="plans-portal-title">
        <header className="panel-header">
          <h2 id="plans-portal-title" className="panel-title">
            Abo verwalten
          </h2>
        </header>
        <p className="panel-meta">
          Ultra kündigen oder Zahlungsmethode ändern — Stripe Kundenportal
          (Testmodus). Flow bleibt nach Kauf lifetime und wird durch Ultra-Kündigung
          nicht entzogen.
        </p>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!online || !checkoutAvailable || portalBusy}
          onClick={() => void openPortal()}
        >
          {portalBusy ? 'Öffne Portal…' : 'Stripe Kundenportal'}
        </button>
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
          Ultra-Coaching ist freigeschaltet.{' '}
          <Link to="/ueben/generator" className="text-link">
            Zum Aufgaben-Generator
          </Link>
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
