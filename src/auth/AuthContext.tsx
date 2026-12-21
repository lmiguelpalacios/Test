import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js'
import {
  clearAuthParamsFromUrl,
  isPasswordResetEnumerationError,
  locationIndicatesPasswordRecovery,
  mapAuthErrorMessage,
  validateAuthCredentials,
  validateNewPassword,
  validateResetEmail,
} from './authMessages'
import { getSupabaseClient } from '../supabase/client'
import { resolveDataBackendMode, type DataBackendMode } from '../supabase/env'

type AuthResult = { ok: true } | { ok: false; message: string }

function thrownAuthMessage(err: unknown): string {
  if (err instanceof Error) return mapAuthErrorMessage(err.message)
  if (typeof err === 'string') return mapAuthErrorMessage(err)
  return mapAuthErrorMessage(undefined)
}

interface AuthContextValue {
  mode: DataBackendMode
  loading: boolean
  session: Session | null
  user: User | null
  /** True while the user arrived via a password-recovery link and has not finished yet. */
  isPasswordRecovery: boolean
  signInWithPassword: (email: string, password: string) => Promise<AuthResult>
  signUpWithPassword: (email: string, password: string) => Promise<AuthResult>
  requestPasswordReset: (email: string) => Promise<AuthResult>
  updatePassword: (password: string, confirmPassword: string) => Promise<AuthResult>
  clearPasswordRecovery: () => void
  /**
   * Signs out. Clears the recovery latch only after a successful logout
   * (or when no client is configured). On failure returns a German error
   * and keeps recovery mode active.
   */
  signOut: () => Promise<AuthResult>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const mode = resolveDataBackendMode()
  const client = mode === 'supabase' ? getSupabaseClient() : null
  const [loading, setLoading] = useState(mode === 'supabase')
  const [session, setSession] = useState<Session | null>(null)
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(() =>
    typeof window !== 'undefined' ? locationIndicatesPasswordRecovery() : false,
  )
  /** Sticky latch: once recovery is detected, stay in recovery until explicit clear/sign-out. */
  const recoveryLatchRef = useRef(isPasswordRecovery)

  const enterPasswordRecovery = useCallback(() => {
    recoveryLatchRef.current = true
    setIsPasswordRecovery(true)
  }, [])

  const clearPasswordRecovery = useCallback(() => {
    recoveryLatchRef.current = false
    setIsPasswordRecovery(false)
    clearAuthParamsFromUrl()
  }, [])

  useEffect(() => {
    if (!client) {
      setLoading(false)
      setSession(null)
      return
    }
    let cancelled = false

    if (locationIndicatesPasswordRecovery()) {
      enterPasswordRecovery()
    }

    client.auth.getSession().then(({ data }) => {
      if (cancelled) return
      // Recovery hash may still be present after getSession; keep the latch.
      if (locationIndicatesPasswordRecovery()) {
        enterPasswordRecovery()
      }
      setSession(data.session)
      setLoading(false)
    })

    const { data: sub } = client.auth.onAuthStateChange(
      (event: AuthChangeEvent, next) => {
        if (event === 'PASSWORD_RECOVERY') {
          enterPasswordRecovery()
        }
        if (event === 'SIGNED_OUT') {
          recoveryLatchRef.current = false
          setIsPasswordRecovery(false)
        }
        // Never drop the latch on INITIAL_SESSION / SIGNED_IN / TOKEN_REFRESHED
        // while the user is still in recovery mode.
        if (recoveryLatchRef.current) {
          setIsPasswordRecovery(true)
        }
        setSession(next)
        setLoading(false)
      },
    )
    return () => {
      cancelled = true
      sub.subscription.unsubscribe()
    }
  }, [client, enterPasswordRecovery])

  const signInWithPassword = useCallback(
    async (email: string, password: string) => {
      if (!client) return { ok: false as const, message: 'Anmeldung ist gerade nicht verfügbar.' }
      const validationError = validateAuthCredentials(email, password)
      if (validationError) return { ok: false as const, message: validationError }
      try {
        const { error } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (error) return { ok: false as const, message: mapAuthErrorMessage(error.message) }
        return { ok: true as const }
      } catch (err) {
        return { ok: false as const, message: thrownAuthMessage(err) }
      }
    },
    [client],
  )

  const signUpWithPassword = useCallback(
    async (email: string, password: string) => {
      if (!client) return { ok: false as const, message: 'Anmeldung ist gerade nicht verfügbar.' }
      const validationError = validateAuthCredentials(email, password)
      if (validationError) return { ok: false as const, message: validationError }
      try {
        const { error } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/`,
          },
        })
        if (error) return { ok: false as const, message: mapAuthErrorMessage(error.message) }
        return { ok: true as const }
      } catch (err) {
        return { ok: false as const, message: thrownAuthMessage(err) }
      }
    },
    [client],
  )

  const requestPasswordReset = useCallback(
    async (email: string) => {
      if (!client) {
        return { ok: false as const, message: 'Passwort-Reset ist gerade nicht verfügbar.' }
      }
      const validationError = validateResetEmail(email)
      if (validationError) return { ok: false as const, message: validationError }
      try {
        const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin,
        })
        if (error) {
          if (isPasswordResetEnumerationError(error.message)) {
            return { ok: true as const }
          }
          return { ok: false as const, message: mapAuthErrorMessage(error.message) }
        }
        return { ok: true as const }
      } catch (err) {
        return { ok: false as const, message: thrownAuthMessage(err) }
      }
    },
    [client],
  )

  const updatePassword = useCallback(
    async (password: string, confirmPassword: string) => {
      if (!client) {
        return { ok: false as const, message: 'Passwort ändern ist gerade nicht verfügbar.' }
      }
      const validationError = validateNewPassword(password, confirmPassword)
      if (validationError) return { ok: false as const, message: validationError }
      try {
        const { error } = await client.auth.updateUser({ password })
        if (error) return { ok: false as const, message: mapAuthErrorMessage(error.message) }
        clearPasswordRecovery()
        return { ok: true as const }
      } catch (err) {
        return { ok: false as const, message: thrownAuthMessage(err) }
      }
    },
    [client, clearPasswordRecovery],
  )

  const signOut = useCallback(async () => {
    if (!client) {
      recoveryLatchRef.current = false
      setIsPasswordRecovery(false)
      clearAuthParamsFromUrl()
      return { ok: true as const }
    }
    try {
      const { error } = await client.auth.signOut()
      if (error) {
        return {
          ok: false as const,
          message: mapAuthErrorMessage(error.message || 'Abmelden fehlgeschlagen.'),
        }
      }
      recoveryLatchRef.current = false
      setIsPasswordRecovery(false)
      clearAuthParamsFromUrl()
      return { ok: true as const }
    } catch (err) {
      return { ok: false as const, message: thrownAuthMessage(err) }
    }
  }, [client])

  const value = useMemo<AuthContextValue>(
    () => ({
      mode,
      loading,
      session,
      user: session?.user ?? null,
      isPasswordRecovery,
      signInWithPassword,
      signUpWithPassword,
      requestPasswordReset,
      updatePassword,
      clearPasswordRecovery,
      signOut,
    }),
    [
      mode,
      loading,
      session,
      isPasswordRecovery,
      signInWithPassword,
      signUpWithPassword,
      requestPasswordReset,
      updatePassword,
      clearPasswordRecovery,
      signOut,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth muss innerhalb von AuthProvider verwendet werden.')
  return ctx
}
