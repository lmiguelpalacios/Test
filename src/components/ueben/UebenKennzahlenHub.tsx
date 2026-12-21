import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useAccounting } from '../../accounting/AccountingContext'
import { UEBEN_HUB_PATH } from '../../learning/uebenHub'
import { DemoBanner } from '../DemoBanner'
import { PageHeader } from '../PageHeader'

export function UebenKennzahlenHub() {
  const { persistWarning } = useAccounting()

  return (
    <div className="page-stack">
      <DemoBanner detail={persistWarning} />
      <PageHeader
        title="BWL-Kennzahlen"
        subtitle="Übungsbereich für Quoten, Liquidität und weitere Kennzahlen"
        actions={
          <Link to={UEBEN_HUB_PATH} className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden />
            Alle Übungsbereiche
          </Link>
        }
      />

      <section className="surface-block ueben-slot" aria-label="Kennzahlen folgen">
        <header className="surface-header">
          <h2 className="surface-title">Aufgaben folgen im nächsten Schritt</h2>
        </header>
        <p className="learn-prose">
          Der Bereich ist angelegt und nimmt die Kennzahlen-Übungen auf, sobald sie
          bereitstehen. Bis dahin hilft der Lernzettel zu den Grundlagen der Kennzahlen.
        </p>
        <Link to="/lernen/bwl-kennzahlen" className="btn btn-primary">
          Lernzettel BWL-Kennzahlen
          <ArrowRight size={16} aria-hidden />
        </Link>
      </section>
    </div>
  )
}
