import { useState, type FormEvent, type ReactNode } from 'react'
import { useAuth } from '../../auth/AuthContext'
import {
  AUTH_PASSWORD_RESET_SENT_MESSAGE,
  AUTH_PASSWORD_UPDATED_MESSAGE,
  AUTH_NEW_PASSWORD_MIN_LENGTH,
  mapAuthErrorMessage,
  validateAuthCredentials,
  validateNewPassword,
  validateResetEmail,
} from '../../auth/authMessages'

function thrownUiMessage(err: unknown): string {
  if (err instanceof Error) return mapAuthErrorMessage(err.message)
  if (typeof err === 'string') return mapAuthErrorMessage(err)
  return mapAuthErrorMessage(undefined)
}
import { useOrg } from '../../auth/OrgContext'
import { FibuFlowLogo } from '../FibuFlowLogo'

type AuthCardView = 'login' | 'forgot'

function AuthBrandLockup() {
  return (
    <div className="auth-brand">
      <FibuFlowLogo size={48} aria-hidden />
      <div className="auth-brand-text">
        <span className="auth-brand-name">FiBuFlow</span>
        <span className="auth-brand-tag">FiBu lernen</span>
      </div>
    </div>
  )
}

function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="auth-gate">
      <div className="auth-card">{children}</div>
    </div>
  )
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const {
    mode,
    loading,
    user,
    isPasswordRecovery,
    signInWithPassword,
    signUpWithPassword,
    requestPasswordReset,
    updatePassword,
    signOut,
  } = useAuth()
  const { loading: orgLoading, activeOrganizationId } = useOrg()
  const [view, setView] = useState<AuthCardView>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState<string | undefined>()
  const [infoMessage, setInfoMessage] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const [passwordUpdateSuccess, setPasswordUpdateSuccess] = useState(false)

  if (mode === 'local') return <>{children}</>
  if (loading) {
    return (
      <div className="auth-gate">
        <p>Sitzung wird geladen…</p>
      </div>
    )
  }

  if (passwordUpdateSuccess) {
    return (
      <AuthShell>
        <AuthBrandLockup />
        <h1>Passwort aktualisiert</h1>
        <p className="auth-info">{AUTH_PASSWORD_UPDATED_MESSAGE}</p>
        <div className="auth-actions" style={{ marginTop: '1rem' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setPasswordUpdateSuccess(false)}
          >
            Weiter zur App
          </button>
        </div>
      </AuthShell>
    )
  }

  if (isPasswordRecovery) {
    const onRecoverySubmit = async (event: FormEvent) => {
      event.preventDefault()
      setMessage(undefined)
      setInfoMessage(undefined)
      const validationError = validateNewPassword(newPassword, confirmPassword)
      if (validationError) {
        setMessage(validationError)
        return
      }
      setBusy(true)
      try {
        const result = await updatePassword(newPassword, confirmPassword)
        if (!result.ok) {
          setMessage(result.message)
          return
        }
        setNewPassword('')
        setConfirmPassword('')
        setPasswordUpdateSuccess(true)
      } catch (err) {
        setMessage(thrownUiMessage(err))
      } finally {
        setBusy(false)
      }
    }

    const onRecoveryCancel = async () => {
      setMessage(undefined)
      setInfoMessage(undefined)
      setBusy(true)
      try {
        const result = await signOut()
        if (!result.ok) {
          setMessage(result.message)
        }
      } catch (err) {
        setMessage(thrownUiMessage(err))
      } finally {
        setBusy(false)
      }
    }

    return (
      <AuthShell>
        <AuthBrandLockup />
        <h1>Neues Passwort festlegen</h1>
        <p className="auth-lead">
          Wähle ein neues Passwort für dein Konto (mindestens {AUTH_NEW_PASSWORD_MIN_LENGTH}{' '}
          Zeichen).
        </p>
        <form className="auth-form" onSubmit={(event) => void onRecoverySubmit(event)}>
          <label>
            Neues Passwort
            <input
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
              minLength={AUTH_NEW_PASSWORD_MIN_LENGTH}
            />
          </label>
          <label>
            Passwort bestätigen
            <input
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
              minLength={AUTH_NEW_PASSWORD_MIN_LENGTH}
            />
          </label>
          {message ? <p className="auth-error">{message}</p> : null}
          <div className="auth-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              Passwort speichern
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() => void onRecoveryCancel()}
            >
              Abbrechen
            </button>
          </div>
        </form>
      </AuthShell>
    )
  }

  if (!user) {
    const openForgot = () => {
      setView('forgot')
      setMessage(undefined)
      setInfoMessage(undefined)
      setPassword('')
    }

    const backToLogin = () => {
      setView('login')
      setMessage(undefined)
      setInfoMessage(undefined)
    }

    const onLoginSubmit = async (event: FormEvent, kind: 'in' | 'up') => {
      event.preventDefault()
      setMessage(undefined)
      setInfoMessage(undefined)
      const validationError = validateAuthCredentials(email, password)
      if (validationError) {
        setMessage(validationError)
        return
      }
      setBusy(true)
      try {
        const result =
          kind === 'in'
            ? await signInWithPassword(email.trim(), password)
            : await signUpWithPassword(email.trim(), password)
        if (!result.ok) setMessage(result.message)
        else if (kind === 'up') {
          setInfoMessage('Konto angelegt — bitte Bestätigungs-E-Mail prüfen, dann anmelden.')
        }
      } catch (err) {
        setMessage(thrownUiMessage(err))
      } finally {
        setBusy(false)
      }
    }

    const onResetRequestSubmit = async (event: FormEvent) => {
      event.preventDefault()
      setMessage(undefined)
      setInfoMessage(undefined)
      const validationError = validateResetEmail(email)
      if (validationError) {
        setMessage(validationError)
        return
      }
      setBusy(true)
      try {
        const result = await requestPasswordReset(email)
        if (!result.ok) {
          setMessage(result.message)
          return
        }
        setInfoMessage(AUTH_PASSWORD_RESET_SENT_MESSAGE)
      } catch (err) {
        setMessage(thrownUiMessage(err))
      } finally {
        setBusy(false)
      }
    }

    if (view === 'forgot') {
      return (
        <AuthShell>
          <AuthBrandLockup />
          <h1>Passwort zurücksetzen</h1>
          <p className="auth-lead">
            Gib deine E-Mail-Adresse ein. Wir schicken dir einen Link zum Zurücksetzen.
          </p>
          <form className="auth-form" onSubmit={(event) => void onResetRequestSubmit(event)}>
            <label>
              E-Mail
              <input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            {message ? <p className="auth-error">{message}</p> : null}
            {infoMessage ? <p className="auth-info">{infoMessage}</p> : null}
            <div className="auth-actions">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                Link senden
              </button>
            </div>
          </form>
          <p className="auth-switch">
            <button type="button" className="auth-text-link" onClick={backToLogin}>
              Zurück zur Anmeldung
            </button>
          </p>
        </AuthShell>
      )
    }

    return (
      <AuthShell>
        <AuthBrandLockup />
        <h1>Anmelden</h1>
        <p className="auth-lead">
          Konto anlegen und anmelden, um Lernen, Üben und deinen Fortschritt zu nutzen.
        </p>
        <form className="auth-form" onSubmit={(event) => void onLoginSubmit(event, 'in')}>
          <label>
            E-Mail
            <input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label>
            Passwort
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={6}
            />
          </label>
          {message ? <p className="auth-error">{message}</p> : null}
          {infoMessage ? <p className="auth-info">{infoMessage}</p> : null}
          <div className="auth-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              Anmelden
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={(event) => void onLoginSubmit(event as unknown as FormEvent, 'up')}
            >
              Registrieren
            </button>
          </div>
        </form>
        <p className="auth-switch">
          <button type="button" className="auth-text-link" onClick={openForgot}>
            Passwort vergessen?
          </button>
        </p>
        <p className="auth-switch">
          <a href="/feedback" className="auth-text-link">
            Feedback senden
          </a>
        </p>
      </AuthShell>
    )
  }

  if (orgLoading) {
    return (
      <div className="auth-gate">
        <p>Konto wird vorbereitet…</p>
      </div>
    )
  }

  if (!activeOrganizationId) {
    return (
      <AuthShell>
        <h1>Konto nicht bereit</h1>
        <p className="auth-lead">
          Dein Lernbereich konnte gerade nicht geladen werden. Bitte später erneut versuchen.
        </p>
        <button type="button" className="btn btn-secondary" onClick={() => void signOut()}>
          Abmelden
        </button>
      </AuthShell>
    )
  }

  return <>{children}</>
}
