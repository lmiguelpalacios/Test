import { NavLink, useLocation } from 'react-router-dom'
import { X } from 'lucide-react'
import { FibuFlowLogo } from '../components/FibuFlowLogo'
import { ModeBadge } from '../components/ModeBadge'
import { companyInfo } from '../data/demo-data'
import { useAccounting } from '../accounting/AccountingContext'
import { navItems } from './nav'

interface SidebarProps {
  open: boolean
  onClose: () => void
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { isLocalDemoMode } = useAccounting()
  const location = useLocation()
  const kontenblattActive = location.pathname.startsWith('/berichte/kontenblatt')

  return (
    <>
      <div
        className={`sidebar-backdrop ${open ? 'visible' : ''}`}
        onClick={onClose}
        aria-hidden={!open}
      />
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Hauptnavigation">
        <div className="sidebar-brand">
          <FibuFlowLogo size={38} className="brand-logo" aria-hidden />
          <div className="brand-text">
            <span className="brand-name">FiBuFlow</span>
            <span className="brand-tag">FiBu lernen</span>
          </div>
          <button
            type="button"
            className="sidebar-close"
            onClick={onClose}
            aria-label="Navigation schließen"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.id}
                to={item.path}
                end={item.path === '/'}
                className={({ isActive }) => {
                  const highlightKonten = item.id === 'konten' && kontenblattActive
                  return `nav-link ${isActive || highlightKonten ? 'active' : ''}`
                }}
                onClick={onClose}
              >
                <Icon size={18} aria-hidden />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="sidebar-footer">
          <ModeBadge />
          <nav className="sidebar-footer-links" aria-label="Weitere Links">
            <NavLink to="/feedback" className="sidebar-footer-link" onClick={onClose}>
              Feedback
            </NavLink>
            <NavLink to="/schule" className="sidebar-footer-link" onClick={onClose}>
              Schule
            </NavLink>
          </nav>
          <p className="sidebar-footnote">
            {isLocalDemoMode
              ? `${companyInfo.name} · Demo`
              : `${companyInfo.name} · Online`}
          </p>
        </div>
      </aside>
    </>
  )
}
