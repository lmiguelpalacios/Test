import { useState, type FormEvent } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { validateAuthCredentials } from '../../auth/authMessages'
import { useOrg } from '../../auth/OrgContext'
import { FibuFlowLogo } from '../FibuFlowLogo'

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { mode, loading, user, signInWithPassword, signUpWithPassword, signOut } =
    useAuth()
  const { loading: orgLoading, activeOrganizationId } = useOrg()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)

  if (mode === 'local') return <>{children}</>
  if (loading) {
    return (
      <div className="auth-gate">
        <p>Sitzung wird geladen…</p>
      </div>
    )
  }

  if (!user) {
    const onSubmit = async (event: FormEvent, kind: 'in' | 'up') => {
      event.preventDefault()
      setMessage(undefined)
      const validationError = validateAuthCredentials(email, password)
      if (validationError) {
        setMessage(validationError)
        return
      }
      setBusy(true)
      const result =
        kind === 'in'
          ? await signInWithPassword(email.trim(), password)
          : await signUpWithPassword(email.trim(), password)
      setBusy(false)
      if (!result.ok) setMessage(result.message)
      else if (kind === 'up') {
        setMessage('Konto angelegt — bitte Bestätigungs-E-Mail prüfen, dann anmelden.')
      }
    }

    return (
      <div className="auth-gate">
        <div className="auth-card">
          <div className="auth-brand">
            <FibuFlowLogo size={48} aria-hidden />
            <div className="auth-brand-text">
              <span className="auth-brand-name">FiBuFlow</span>
              <span className="auth-brand-tag">FiBu lernen</span>
            </div>
          </div>
          <h1>Anmelden</h1>
          <p className="auth-lead">
            Konto anlegen und anmelden, um Lernen, Üben und deinen Fortschritt zu nutzen.
          </p>
          <form className="auth-form" onSubmit={(event) => void onSubmit(event, 'in')}>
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
            <div className="auth-actions">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                Anmelden
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={(event) => void onSubmit(event as unknown as FormEvent, 'up')}
              >
                Registrieren
              </button>
            </div>
          </form>
        </div>
      </div>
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
      <div className="auth-gate">
        <div className="auth-card">
          <h1>Konto nicht bereit</h1>
          <p className="auth-lead">
            Dein Lernbereich konnte gerade nicht geladen werden. Bitte später erneut
            versuchen.
          </p>
          <button type="button" className="btn btn-secondary" onClick={() => void signOut()}>
            Abmelden
          </button>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
