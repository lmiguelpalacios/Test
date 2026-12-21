import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAccounting } from '../../accounting/AccountingContext'
import { UEBEN_HUB_PATH } from '../../learning/uebenHub'
import { DemoBanner } from '../DemoBanner'
import { PageHeader } from '../PageHeader'

export function UebenThemaVorschlagen() {
  const { persistWarning } = useAccounting()

  return (
    <div className="page-stack">
      <DemoBanner detail={persistWarning} />
      <PageHeader
        title="Thema vorschlagen"
        subtitle="Fehlende Übungsthemen sammeln — Freischaltung im nächsten Schritt"
        actions={
          <Link to={UEBEN_HUB_PATH} className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden />
            Alle Übungsbereiche
          </Link>
        }
      />

      <section className="surface-block ueben-slot" aria-label="Themenvorschlag folgt">
        <header className="surface-header">
          <h2 className="surface-title">Vorschlagsweg vorbereitet</h2>
        </header>
        <p className="learn-prose">
          Hier entsteht der Weg, ein fehlendes Buchungs- oder Abschlussthema vorzuschlagen.
          Das Formular und die Auswertung folgen im nächsten Schritt. Bis dahin bleiben
          die vorhandenen Übungsbereiche der Einstieg.
        </p>
        <ul className="lernzettel-pitfalls-list">
          <li>Vorgesehen: Themenwunsch, kurzer Buchungsfall, optionaler Kontenrahmen-Bezug.</li>
          <li>Keine Änderung an bestehenden Aufgaben-URLs oder am Lernfortschritt.</li>
        </ul>
      </section>
    </div>
  )
}
