import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { attributeReferral } from './api'
import {
  captureReferralCodeFromSearch,
  clearPendingReferralCode,
  readPendingReferralCode,
} from './capture'

/**
 * Persist ?ref=CODE from any landing route; attribute once a user session exists.
 */
export function ReferralCapture() {
  const location = useLocation()
  const { mode, user } = useAuth()

  useEffect(() => {
    captureReferralCodeFromSearch(location.search)
  }, [location.search])

  useEffect(() => {
    const pending = readPendingReferralCode()
    if (!pending) return
    // Demo always has a local identity; online waits for auth.
    if (mode === 'supabase' && !user) return

    void attributeReferral({
      mode,
      code: pending,
      userId: user?.id,
    })
      .then((result) => {
        // Keep the pending code on backend/network errors so a later retry can
        // attribute. Never treat supabase-mode failures as a local demo write.
        if (result.ok || result.reason === 'self_referral') {
          clearPendingReferralCode()
        }
      })
      .catch(() => {
        // Keep pending for retry; avoid unhandled rejection noise.
      })
  }, [mode, user?.id])

  return null
}
