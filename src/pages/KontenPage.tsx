import { Link } from 'react-router-dom'
import { DemoBanner } from '../components/DemoBanner'
import { PageHeader } from '../components/PageHeader'
import { ChartOfAccountsPanel } from '../components/buchhaltung/ChartOfAccountsPanel'

export function KontenPage() {
  return (
    <div className="page-stack">
      <DemoBanner detail="Schulkontenrahmen Industrie." />
      <PageHeader
        title="Konten"
        subtitle="Schulkontenrahmen mit Suche, Klassen und aktuellen Salden"
        actions={
          <Link to="/journal" className="btn btn-secondary">
            Zum Journal
          </Link>
        }
      />
      <ChartOfAccountsPanel />
    </div>
  )
}
