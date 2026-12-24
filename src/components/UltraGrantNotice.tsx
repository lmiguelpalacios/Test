import { useCallback, useEffect, useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { useEntitlement } from '../entitlements'
import {
  loadPendingUltraNotice,
  markPendingUltraNoticeSeen,
  ultraGrantNoticeText,
  type UltraNoticeUnlock,
} from '../ultraGrantNotice'

export function UltraGrantNotice() {
  const { mode, user } = useAuth()
  const { grants, loading } = useEntitlement()
  const [endsAt, setEndsAt] = useState<string | null>(null)
  const [unlocks, setUnlocks] = useState<UltraNoticeUnlock[]>([])
  const [visible, setVisible] = useState(false)
  const titleId = useId()

  useEffect(() => {
    let cancelled = false
    if (loading) return
    if (mode === 'supabase' && !user) {
      setVisible(false)
      setEndsAt(null)
      setUnlocks([])
      return
    }

    void loadPendingUltraNotice({ mode }).then((result) => {
      if (cancelled) return
      if (!result.ok || !result.show || !result.endsAt) {
        setVisible(false)
        setEndsAt(null)
        setUnlocks([])
        return
      }
      setEndsAt(result.endsAt)
      setUnlocks(result.unlocks)
      setVisible(true)
    })

    return () => {
      cancelled = true
    }
  }, [mode, user, loading, grants])

  const dismiss = useCallback(async () => {
    setVisible(false)
    await markPendingUltraNoticeSeen({ mode, unlocks })
  }, [mode, unlocks])

  useEffect(() => {
    if (!visible) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        void dismiss()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [visible, dismiss])

  if (!visible || !endsAt) return null

  return (
    <div
      className="ultra-grant-notice"
      role="status"
      aria-labelledby={titleId}
    >
      <p id={titleId} className="ultra-grant-notice-text">
        {ultraGrantNoticeText(endsAt)}.{' '}
        <Link to="/plaene" className="text-link">
          Pläne ansehen
        </Link>
      </p>
      <button
        type="button"
        className="ultra-grant-notice-close"
        onClick={() => void dismiss()}
        aria-label="Hinweis schließen"
      >
        <X size={16} aria-hidden />
      </button>
    </div>
  )
}
