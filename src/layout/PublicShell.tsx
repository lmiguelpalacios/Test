import { Link, Outlet } from 'react-router-dom'
import { FibuFlowLogo } from '../components/FibuFlowLogo'

/** Minimal chrome for public routes (e.g. /feedback) outside AuthGate. */
export function PublicShell() {
  return (
    <div className="app-shell feedback-public-shell">
      <div className="app-atmosphere" aria-hidden />
      <div className="feedback-public-frame">
        <header className="feedback-public-header">
          <Link to="/" className="feedback-public-brand">
            <FibuFlowLogo size={36} aria-hidden />
            <span className="brand-text">
              <span className="brand-name">FiBuFlow</span>
              <span className="brand-tag">FiBu lernen</span>
            </span>
          </Link>
          <Link to="/" className="btn btn-secondary">
            Zur Anmeldung
          </Link>
        </header>
        <main className="app-content feedback-public-main">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
