import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { DemoBanner } from '../components/DemoBanner'
import { ModeBadge } from '../components/ModeBadge'
import { PageHeader } from '../components/PageHeader'
import { PlanBadge } from '../components/PlanBadge'
import { useEntitlement } from '../entitlements'
import {
  DEMO_FRIEND_CODE,
  REFERRAL_ULTRA_MONTHS,
  attributeReferral,
  buildReferralShareUrl,
  captureReferralCodeFromSearch,
  clearPendingReferralCode,
  demoSimulateFriendPurchase,
  demoSimulateFriendRefund,
  ensureReferralCode,
  fetchReferralAudit,
  fetchReferralDashboard,
  readPendingReferralCode,
  type ReferralAuditEntry,
  type ReferralDashboard,
} from '../referral'

function formatDeDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) return '—'
  return new Intl.DateTimeFormat('de-DE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Berlin',
  }).format(new Date(ms))
}

function auditLabel(eventType: string): string {
  switch (eventType) {
    case 'code_created':
      return 'Code erstellt'
    case 'attributed':
      return 'Zuordnung'
    case 'attribute_rejected':
      return 'Zuordnung abgelehnt'
    case 'reward_granted':
      return 'Belohnung gutgeschrieben'
    case 'reward_revoked':
      return 'Belohnung widerrufen'
    case 'reward_blocked':
      return 'Belohnung blockiert'
    case 'ignored_renewal':
      return 'Verlängerung ignoriert'
    case 'demo_simulated_purchase':
      return 'Demo: Kauf simuliert'
    case 'demo_simulated_refund':
      return 'Demo: Erstattung simuliert'
    default:
      return eventType
  }
}

export function EmpfehlungPage() {
  const { mode, user } = useAuth()
  const { refresh: refreshEntitlements } = useEntitlement()
  const [searchParams, setSearchParams] = useSearchParams()
  const [dashboard, setDashboard] = useState<ReferralDashboard | null>(null)
  const [audit, setAudit] = useState<ReferralAuditEntry[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const shareUrl = useMemo(() => {
    if (!dashboard?.code) return null
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://fibuflow.cloud'
    return buildReferralShareUrl(origin, dashboard.code)
  }, [dashboard?.code])

  const reload = useCallback(async () => {
    const next = await fetchReferralDashboard({
      mode,
      userId: user?.id,
    })
    setDashboard(next)
    if (!next.ok) {
      setError(
        next.reason === 'not_authenticated'
          ? 'Bitte anmelden, um den Empfehlungslink zu laden.'
          : 'Empfehlungsdaten konnten nicht geladen werden.',
      )
      setAudit([])
      return
    }
    const nextAudit = await fetchReferralAudit({
      mode,
      userId: user?.id,
    })
    if (!nextAudit.ok) {
      setAudit([])
      setError('Empfehlungs-Audit konnte nicht geladen werden.')
      return
    }
    setAudit(nextAudit.entries)
  }, [mode, user?.id])

  useEffect(() => {
    const fromUrl = captureReferralCodeFromSearch(searchParams.toString())
    if (fromUrl) {
      const next = new URLSearchParams(searchParams)
      next.delete('ref')
      setSearchParams(next, { replace: true })
    }
  }, [searchParams, setSearchParams])

  useEffect(() => {
    void (async () => {
      setError(null)
      try {
        const ensured = await ensureReferralCode({ mode, userId: user?.id })
        if (!ensured.ok) {
          setDashboard({
            ok: false,
            code: null,
            stats: { pending: 0, rewarded: 0, revokedOrBlocked: 0 },
            asReferred: null,
            reason: ensured.reason,
          })
          setAudit([])
          setError(
            ensured.reason === 'not_authenticated'
              ? 'Bitte anmelden, um den Empfehlungslink zu laden.'
              : 'Empfehlungslink konnte nicht geladen werden.',
          )
          return
        }
        const pending = readPendingReferralCode()
        if (pending) {
          const result = await attributeReferral({
            mode,
            code: pending,
            userId: user?.id,
          })
          if (result.ok) {
            clearPendingReferralCode()
            setMessage(
              result.reason === 'already_attributed'
                ? 'Empfehlung war bereits zugeordnet.'
                : 'Empfehlung übernommen — belohnt wird erst bei erfolgreichem Flow-Kauf oder Ultra-Abo.',
            )
          } else if (result.reason === 'self_referral') {
            clearPendingReferralCode()
            setError('Eigene Empfehlungslinks zählen nicht.')
          } else if (result.reason === 'unknown_code') {
            setError('Unbekannter Empfehlungscode.')
          } else if (result.reason === 'rpc_unavailable') {
            setError('Empfehlung konnte nicht zugeordnet werden.')
          }
        }
        await reload()
      } catch {
        setDashboard(null)
        setAudit([])
        setError('Empfehlungsdaten konnten nicht geladen werden.')
      }
    })()
  }, [mode, user?.id, reload])

  async function handleCopy(): Promise<void> {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Link konnte nicht kopiert werden.')
    }
  }

  async function handleDemoPurchase(): Promise<void> {
    setBusy(true)
    setError(null)
    const result = demoSimulateFriendPurchase(user?.id, 'flow')
    setBusy(false)
    if (!result.ok) {
      setError(`Demo-Kauf fehlgeschlagen: ${result.reason}`)
      return
    }
    setMessage(
      `Demo: Freund hat Flow gekauft — du erhältst ${REFERRAL_ULTRA_MONTHS} Monat Ultra (Quelle: referral).`,
    )
    await refreshEntitlements()
    await reload()
  }

  async function handleDemoRefund(): Promise<void> {
    setBusy(true)
    setError(null)
    const result = demoSimulateFriendRefund(user?.id)
    setBusy(false)
    if (!result.ok) {
      setError(`Demo-Erstattung: ${result.reason}`)
      return
    }
    setMessage(
      'Demo: Erstattung — Referral-Ultra widerrufen und erneute Belohnung blockiert.',
    )
    await refreshEntitlements()
    await reload()
  }

  return (
    <div className="page-stack">
      <DemoBanner />

      <PageHeader
        title="Empfehlungen"
        subtitle="Privater Link — 1 Monat Ultra bei erstem erfolgreichem Flow-Kauf oder Ultra-Abo"
        actions={
          <>
            <PlanBadge />
            <ModeBadge />
          </>
        }
      />

      <section className="panel">
        <h2 className="panel-title">Dein Link</h2>
        <p className="panel-meta">
          Teile deinen persönlichen Link. Die Belohnung ist ein eigener Ultra-Zugang
          (Quelle <code>referral</code>), unabhängig von Stripe- oder Testgruppen-Ultra.
          Verlängerungen belohnen nicht. Erstattungen widerrufen und sperren die
          Belohnung.
        </p>
        {dashboard?.ok && dashboard.code ? (
          <dl className="settings-dl">
            <div>
              <dt>Code</dt>
              <dd>
                <code>{dashboard.code}</code>
              </dd>
            </div>
            <div>
              <dt>Link</dt>
              <dd style={{ wordBreak: 'break-all' }}>{shareUrl}</dd>
            </div>
          </dl>
        ) : (
          <p className="panel-meta">
            {error ? 'Code nicht verfügbar.' : 'Code wird geladen…'}
          </p>
        )}
        <div className="page-actions-row">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void handleCopy()}
            disabled={!shareUrl}
          >
            {copied ? 'Kopiert' : 'Link kopieren'}
          </button>
        </div>
      </section>

      <section className="panel">
        <h2 className="panel-title">Stand</h2>
        <dl className="settings-dl">
          <div>
            <dt>Ausstehend</dt>
            <dd>{dashboard?.stats.pending ?? 0}</dd>
          </div>
          <div>
            <dt>Belohnt</dt>
            <dd>{dashboard?.stats.rewarded ?? 0}</dd>
          </div>
          <div>
            <dt>Widerrufen / blockiert</dt>
            <dd>{dashboard?.stats.revokedOrBlocked ?? 0}</dd>
          </div>
        </dl>
        {dashboard?.asReferred ? (
          <p className="panel-meta" role="status">
            Du wurdest empfohlen mit Code <code>{dashboard.asReferred.code}</code>{' '}
            ({dashboard.asReferred.status},{' '}
            {formatDeDate(dashboard.asReferred.attributedAt)}).
          </p>
        ) : (
          <p className="panel-meta">
            Noch keiner Empfehlung zugeordnet
            {mode === 'local'
              ? ` — Demo: Code ${DEMO_FRIEND_CODE} setzt eine Zuordnung ohne Selbstempfehlung.`
              : '.'}
          </p>
        )}
        {message ? (
          <p className="panel-meta" role="status">
            {message}
          </p>
        ) : null}
        {error ? (
          <p className="panel-meta" role="alert">
            {error}
          </p>
        ) : null}
      </section>

      {mode === 'local' ? (
        <section className="panel">
          <h2 className="panel-title">Demo / Preview</h2>
          <p className="panel-meta">
            Simuliere den Stripe-Pfad lokal: Freund kauft Flow → 1 Monat Ultra für dich;
            Erstattung → Widerruf und Sperre.
          </p>
          <div className="page-actions-row">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() => void handleDemoPurchase()}
            >
              Freund kauft Flow
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() => void handleDemoRefund()}
            >
              Erstattung simulieren
            </button>
          </div>
        </section>
      ) : null}

      <section className="panel">
        <h2 className="panel-title">Audit</h2>
        {audit.length === 0 ? (
          <p className="panel-meta">Noch keine Ereignisse.</p>
        ) : (
          <dl className="settings-dl">
            {audit.slice(0, 12).map((entry) => (
              <div key={entry.id}>
                <dt>{auditLabel(entry.eventType)}</dt>
                <dd>{formatDeDate(entry.createdAt)}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <p className="panel-meta">
        <Link to="/einstellungen">Zurück zu Einstellungen</Link>
        {' · '}
        <Link to="/plaene">Pläne</Link>
      </p>
    </div>
  )
}
