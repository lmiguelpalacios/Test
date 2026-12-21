import { Link } from 'react-router-dom'
import { DemoBanner } from '../components/DemoBanner'
import { PageHeader } from '../components/PageHeader'
import { KontenAccountsPanel } from '../components/konten/KontenAccountsPanel'

export function KontenPage() {
  return (
    <div className="page-stack">
      <DemoBanner detail="Schulkontenrahmen Industrie." />
      <PageHeader
        title="Konten"
        subtitle="Schulkontenrahmen als Tabelle — suchen, nach Kontenklasse filtern, T-Konto öffnen"
        actions={
          <Link to="/journal" className="btn btn-secondary">
            Zum Journal
          </Link>
        }
      />
      <KontenAccountsPanel />
    </div>
  )
}
