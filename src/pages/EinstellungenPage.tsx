import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { DemoBanner } from '../components/DemoBanner'
import { ModeBadge } from '../components/ModeBadge'
import { PlanBadge } from '../components/PlanBadge'
import { WorkspaceImportWizard } from '../components/import/WorkspaceImportWizard'
import { PageHeader } from '../components/PageHeader'
import { useAccounting } from '../accounting/AccountingContext'
import { useEntitlement } from '../entitlements'
import { getPlan } from '../plans'
import { canManageAdminTestGroups } from '../testGroups'

export function EinstellungenPage() {
  const { mode, user, signOut } = useAuth()
  const { capabilities, backendBusy, reloadFromBackend } = useAccounting()
  const { planId, hasFullCatalog } = useEntitlement()
  const [reloadMessage, setReloadMessage] = useState<string | undefined>()
  const [showTestGroups, setShowTestGroups] = useState(mode === 'local')
  const plan = getPlan(planId)

  useEffect(() => {
    void canManageAdminTestGroups({ mode }).then(setShowTestGroups)
  }, [mode])

  return (
    <div className="page-stack">
      <DemoBanner />

      <PageHeader
        title="Einstellungen"
        subtitle="Konto und Plan"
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
        {showTestGroups ? (
          <>
            <p className="panel-meta" role="status">
              Testgruppen: Kohorte anlegen, Ultra pro Mitglied wählen oder
              einzeln freischalten (3 Monate, ohne Stripe). Nur für
              Plattform-Admins.
            </p>
            <Link to="/testgruppen" className="btn btn-secondary">
              Testgruppen öffnen
            </Link>
          </>
        ) : null}
        <p className="panel-meta" role="status">
          Privates Empfehlungsprogramm: persönlicher Link — 1 Monat Ultra bei
          erstem erfolgreichem Flow-Kauf oder Ultra-Abo (nicht bei Verlängerung).
        </p>
        <Link to="/empfehlung" className="btn btn-secondary">
          Empfehlungen öffnen
        </Link>
        <p className="panel-meta" role="status">
          Feedback: Kontaktformular oder WhatsApp Business — Fehler, Ideen und
          Hinweise zu Aufgaben.
        </p>
        <Link to="/feedback" className="btn btn-secondary">
          Feedback senden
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
        {mode === 'supabase' ? (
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
        ) : null}
        {reloadMessage ? <p className="auth-info">{reloadMessage}</p> : null}
        {mode === 'supabase' && user ? (
          <button type="button" className="btn btn-secondary" onClick={() => void signOut()}>
            Abmelden
          </button>
        ) : null}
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
