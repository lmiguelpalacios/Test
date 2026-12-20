import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useOrg } from '../auth/OrgContext'
import { DemoBanner } from '../components/DemoBanner'
import { ModeBadge } from '../components/ModeBadge'
import { PlanBadge } from '../components/PlanBadge'
import { WorkspaceImportWizard } from '../components/import/WorkspaceImportWizard'
import { PageHeader } from '../components/PageHeader'
import { useAccounting } from '../accounting/AccountingContext'
import { VAT_DISABLED_NOTE } from '../accounting/vat'
import { UpgradeCallout, useEntitlement } from '../entitlements'
import { getPlan } from '../plans'

export function EinstellungenPage() {
  const { mode, user, signOut } = useAuth()
  const {
    memberships,
    activeOrganizationId,
    activeMembership,
    setActiveOrganizationId,
  } = useOrg()
  const { capabilities, backendBusy, reloadFromBackend, vatEnabled, setVatEnabled } =
    useAccounting()
  const { planId, hasFullCatalog, canAccess } = useEntitlement()
  const testGroupsUnlocked = canAccess('test_groups') || mode === 'local'
  const [reloadMessage, setReloadMessage] = useState<string | undefined>()
  const [vatMessage, setVatMessage] = useState<string | undefined>()
  const [vatBusy, setVatBusy] = useState(false)
  const canEditVat = mode === 'local' || activeMembership?.role === 'owner'
  const plan = getPlan(planId)

  return (
    <div className="page-stack">
      <DemoBanner />

      <PageHeader
        title="Einstellungen"
        subtitle="Konto, Klasse und Umsatzsteuer"
        actions={
          <>
            <PlanBadge />
            <ModeBadge />
          </>
        }
      />

      <section className="panel">
        <h2 className="panel-title">Über FiBuFlow</h2>
        <p className="panel-meta">
          FiBuFlow ist die Lern-App für Finanzbuchhaltung. Das Übungsunternehmen in den
          Aufgaben bleibt Nordlicht Handels GmbH.
        </p>
      </section>

      <section className="panel">
        <h2 className="panel-title">Plan</h2>
        <dl className="settings-dl">
          <div>
            <dt>Aktuell</dt>
            <dd>{plan.label}</dd>
          </div>
          <div>
            <dt>Katalog</dt>
            <dd>
              {hasFullCatalog
                ? 'Voller Katalog'
                : 'Free: eine Aufgabe pro Themenkategorie'}
            </dd>
          </div>
          <div>
            <dt>Hinweis</dt>
            <dd>
              Stripe Checkout (Testmodus) unter Pläne — Preview ohne Secrets
              bleibt Demo.
            </dd>
          </div>
        </dl>
        <p className="panel-meta">{plan.tagline}</p>
        {testGroupsUnlocked ? (
          <>
            <p className="panel-meta" role="status">
              Testgruppen: Kohorte anlegen, Nutzer zuweisen, Ultra für 3 Monate
              freischalten (ohne Stripe). Flow bleibt danach bestehen.
            </p>
            <Link to="/testgruppen" className="btn btn-secondary">
              Testgruppen öffnen
            </Link>
          </>
        ) : (
          <UpgradeCallout
            requiredPlan="flow"
            compact
            title="Testgruppen mit Flow"
            detail="Im Free-Tarif sind Testgruppen noch gesperrt."
          />
        )}
        <p className="panel-meta" role="status">
          Privates Empfehlungsprogramm: persönlicher Link — 1 Monat Ultra bei
          erstem erfolgreichem Flow-Kauf oder Ultra-Abo (nicht bei Verlängerung).
        </p>
        <Link to="/empfehlung" className="btn btn-secondary">
          Empfehlungen öffnen
        </Link>
        <p className="panel-meta" role="status">
          Schul-Kontakt: Anfrageformular für Schulen. Kein LMS — Verträge
          manuell außerhalb der Plattform. Plattform-Admins pflegen den Status.
          Schul-Empfehlung: 100 € brutto nach Vermittlung, Vertrag und Zahlung —
          nur manuelle Admin-Freigabe, keine automatische Auszahlung.
        </p>
        <Link to="/schule" className="btn btn-secondary">
          Schule anfragen
        </Link>
        <Link to="/schule/admin" className="btn btn-secondary">
          Schulkontakte (Admin)
        </Link>
        <Link to="/schule/admin#schul-empfehlung" className="btn btn-secondary">
          Schul-Empfehlungsprämie
        </Link>
        <Link to="/plaene" className="btn btn-secondary">
          Pläne vergleichen
        </Link>
      </section>

      <section className="panel">
        <h2 className="panel-title">Konto</h2>
        <dl className="settings-dl">
          <div>
            <dt>Modus</dt>
            <dd>{mode === 'local' ? 'Demo' : 'Online'}</dd>
          </div>
          <div>
            <dt>Benutzer</dt>
            <dd>{user?.email ?? '— (Demo ohne Login)'}</dd>
          </div>
        </dl>
        {mode === 'supabase' && user ? (
          <button type="button" className="btn btn-secondary" onClick={() => void signOut()}>
            Abmelden
          </button>
        ) : null}
      </section>

      {mode === 'supabase' ? (
        <section className="panel">
          <h2 className="panel-title">Klasse</h2>
          {memberships.length === 0 ? (
            <p className="panel-meta">Noch keine Klasse — lass dich von deiner Lehrkraft einladen.</p>
          ) : (
            <ul className="org-list">
              {memberships.map((item) => (
                <li key={item.organizationId}>
                  <button
                    type="button"
                    className={
                      item.organizationId === activeOrganizationId
                        ? 'btn btn-primary'
                        : 'btn btn-secondary'
                    }
                    onClick={() => setActiveOrganizationId(item.organizationId)}
                  >
                    {item.organizationName} · {item.role}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {activeMembership ? (
            <p className="panel-meta">
              Aktiv: {activeMembership.organizationName} ({activeMembership.role})
            </p>
          ) : null}
          <button
            type="button"
            className="btn btn-secondary"
            disabled={backendBusy}
            onClick={() => {
              void reloadFromBackend().then(() =>
                setReloadMessage('Daten neu geladen.'),
              )
            }}
          >
            {backendBusy ? 'Lädt…' : 'Neu laden'}
          </button>
          {reloadMessage ? <p className="auth-info">{reloadMessage}</p> : null}
        </section>
      ) : null}

      <section className="panel">
        <h2 className="panel-title">Umsatzsteuer</h2>
        <label className="vat-toggle">
          <input
            type="checkbox"
            checked={vatEnabled}
            disabled={!canEditVat || vatBusy}
            onChange={(event) => {
              const next = event.target.checked
              setVatMessage(undefined)
              setVatBusy(true)
              void setVatEnabled(next).then((result) => {
                setVatBusy(false)
                setVatMessage(
                  result.ok
                    ? next
                      ? 'Umsatzsteuer ist an. Neue Buchungen verwenden 0 %, 7 % oder 19 %.'
                      : 'Umsatzsteuer ist aus.'
                    : result.message,
                )
              })
            }}
          />
          <span>Umsatzsteuer</span>
        </label>
        <p className="panel-meta">
          {vatEnabled
            ? 'Neue Buchungen erfassen 0 %, 7 % oder 19 %.'
            : VAT_DISABLED_NOTE}
        </p>
        {!canEditVat ? (
          <p className="panel-meta">Nur Inhaber können die Umsatzsteuer umschalten.</p>
        ) : null}
        {vatMessage ? <p className="auth-info">{vatMessage}</p> : null}
      </section>

      {!capabilities.learningPracticeJournal || !capabilities.manualJournal ? (
        <section className="panel">
          <h2 className="panel-title">Hinweise</h2>
          {!capabilities.learningPracticeJournal ? (
            <p className="panel-meta">
              Übungsbuchungen ins Journal sind online noch nicht verfügbar. Bewertung und
              Fortschritt funktionieren weiterhin.
            </p>
          ) : null}
          {!capabilities.manualJournal ? (
            <p className="panel-meta">
              Manuelle Journalbuchungen sind online nicht verfügbar — Buchungen laufen über
              Verkauf und Einkauf.
            </p>
          ) : null}
        </section>
      ) : null}

      <WorkspaceImportWizard />
    </div>
  )
}
