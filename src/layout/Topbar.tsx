import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Menu, Settings, LogOut, Layers, MessageSquare } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { FibuFlowLogo } from '../components/FibuFlowLogo'
import { ModeBadge } from '../components/ModeBadge'
import { companyInfo } from '../data/demo-data'
import { navItems } from './nav'

interface TopbarProps {
  onMenuClick: () => void
}

export function Topbar({ onMenuClick }: TopbarProps) {
  const location = useLocation()
  const { user, mode, signOut } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const current =
    navItems.find((item) =>
      item.path === '/'
        ? location.pathname === '/'
        : location.pathname.startsWith(item.path),
    ) ??
    (location.pathname.startsWith('/berichte/kontenblatt')
      ? { label: 'Kontenblatt' }
      : location.pathname.startsWith('/schule/admin')
        ? { label: 'Schulkontakte' }
        : location.pathname.startsWith('/schule')
          ? { label: 'Schule anfragen' }
          : location.pathname.startsWith('/feedback')
            ? { label: 'Feedback' }
            : location.pathname.startsWith('/plaene')
              ? { label: 'Pläne' }
              : location.pathname.startsWith('/einstellungen')
                ? { label: 'Einstellungen' }
                : location.pathname.startsWith('/empfehlung')
                  ? { label: 'Empfehlungen' }
                  : navItems[0])

  const displayName = user?.email?.split('@')[0] ?? 'Lernende/r'
  const roleLabel = mode === 'local' ? 'Demo-Zugang' : 'Online'
  const avatarLabel = (displayName.slice(0, 2) || 'FF').toUpperCase()

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!menuOpen) return
    const onPointer = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="icon-button menu-button"
          onClick={onMenuClick}
          aria-label="Navigation öffnen"
        >
          <Menu size={20} />
        </button>
        <div className="topbar-brand">
          <FibuFlowLogo size={28} className="topbar-brand-logo" aria-hidden />
          <span className="topbar-brand-name">FiBuFlow</span>
        </div>
        <div className="topbar-title">
          <p className="topbar-section">{current.label}</p>
          <p className="topbar-period">{companyInfo.businessPeriod}</p>
        </div>
      </div>

      <div className="topbar-right">
        <ModeBadge compact />
        <div className="user-menu" ref={menuRef}>
          <button
            type="button"
            className="user-chip user-chip-button"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="user-avatar" aria-hidden>
              {avatarLabel}
            </span>
            <span className="user-meta">
              <span className="user-name">{displayName}</span>
              <span className="user-role">{roleLabel}</span>
            </span>
            <ChevronDown size={14} aria-hidden className="user-chevron" />
          </button>
          {menuOpen ? (
            <div className="user-dropdown" role="menu">
              <Link
                to="/plaene"
                className="user-dropdown-item"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
              >
                <Layers size={16} aria-hidden />
                Pläne
              </Link>
              <Link
                to="/feedback"
                className="user-dropdown-item"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
              >
                <MessageSquare size={16} aria-hidden />
                Feedback
              </Link>
              <Link
                to="/einstellungen"
                className="user-dropdown-item"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
              >
                <Settings size={16} aria-hidden />
                Einstellungen
              </Link>
              {mode === 'supabase' && user ? (
                <button
                  type="button"
                  className="user-dropdown-item"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false)
                    void signOut()
                  }}
                >
                  <LogOut size={16} aria-hidden />
                  Abmelden
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </header>
  )
}
