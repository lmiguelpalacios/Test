import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { DemoBanner } from '../components/DemoBanner'
import { ModeBadge } from '../components/ModeBadge'
import { PageHeader } from '../components/PageHeader'
import { PlanBadge } from '../components/PlanBadge'
import {
  CONTRACTS_OUTSIDE_NOTE,
  SCHOOL_TYPE_OPTIONS,
  canManageSchoolContacts,
  submitSchoolContact,
} from '../schoolContact'
import { SCHOOL_REFERRAL_PRIZE_COPY } from '../schoolReferral'

export function SchulePage() {
  const { mode, user } = useAuth()
  const [schoolName, setSchoolName] = useState('')
  const [schoolType, setSchoolType] = useState<string>(SCHOOL_TYPE_OPTIONS[0])
  const [address, setAddress] = useState('')
  const [website, setWebsite] = useState('')
  const [contactName, setContactName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [itAdminName, setItAdminName] = useState('')
  const [itAdminEmail, setItAdminEmail] = useState('')
  const [itAdminPhone, setItAdminPhone] = useState('')
  const [estimatedUsers, setEstimatedUsers] = useState('')
  const [message, setMessage] = useState('')
  const [referrerNote, setReferrerNote] = useState('')
  /** Honeypot — leave empty; bots fill it. */
  const [companyUrl, setCompanyUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successId, setSuccessId] = useState<string | null>(null)
  const [canAdmin, setCanAdmin] = useState(mode === 'local')

  useEffect(() => {
    void canManageSchoolContacts({ mode }).then(setCanAdmin)
  }, [mode])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setSuccessId(null)
    try {
      const usersRaw = estimatedUsers.trim()
      const users =
        usersRaw === '' ? null : Number.parseInt(usersRaw, 10)
      const result = await submitSchoolContact({
        mode,
        userId: user?.id ?? null,
        companyUrl,
        input: {
          schoolName,
          schoolType,
          address,
          website,
          contactName,
          phone,
          email,
          itAdminName,
          itAdminEmail,
          itAdminPhone,
          estimatedUsers: users,
          message,
          referrerNote,
        },
      })
      if (!result.ok) {
        switch (result.reason) {
          case 'invalid_email':
            setError('Bitte eine gültige E-Mail-Adresse angeben.')
            break
          case 'invalid_it_admin_email':
            setError('IT-Admin-E-Mail ist ungültig.')
            break
          case 'invalid_users':
            setError('Nutzerzahl muss eine positive Zahl sein.')
            break
          case 'validation':
            setError('Bitte alle Pflichtfelder ausfüllen.')
            break
          case 'rate_limited':
            setError('Zu viele Anfragen. Bitte später erneut versuchen.')
            break
          case 'spam':
            setError('Anfrage abgelehnt.')
            break
          default:
            setError(
              'Anfrage konnte nicht gespeichert werden. Bitte später erneut versuchen.',
            )
        }
        return
      }
      setSuccessId(result.id)
      setSchoolName('')
      setAddress('')
      setWebsite('')
      setContactName('')
      setPhone('')
      setEmail('')
      setItAdminName('')
      setItAdminEmail('')
      setItAdminPhone('')
      setEstimatedUsers('')
      setMessage('')
      setReferrerNote('')
      setCompanyUrl('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page-stack">
      <DemoBanner />

      <PageHeader
        title="Schule anfragen"
        subtitle="Kontaktformular für Schulen — kein LMS, Verträge manuell"
        actions={
          <>
            <PlanBadge />
            <ModeBadge />
          </>
        }
      />

      <section className="panel">
        <h2 className="panel-title">Schul-Kontakt</h2>
        <p className="panel-meta">
          Für Schulen und Bildungsträger: Anfrage senden. Wir melden uns mit
          einem manuellen Angebot — {CONTRACTS_OUTSIDE_NOTE}
        </p>
        <p className="panel-meta">{SCHOOL_REFERRAL_PRIZE_COPY}</p>
        {canAdmin ? (
          <p className="panel-meta">
            <Link to="/schule/admin#schul-empfehlung" className="text-link">
              Zur Admin-Statuspipeline &amp; Empfehlungsprämie
            </Link>
          </p>
        ) : null}
      </section>

      <section className="panel">
        <h2 className="panel-title">Anfrage senden</h2>
        {successId ? (
          <p className="panel-note" role="status">
            Danke — deine Anfrage ist eingegangen (Status: Neu). Referenz:{' '}
            <code>{successId.slice(0, 8)}</code>
          </p>
        ) : null}
        {error ? (
          <p className="auth-error" role="alert">
            {error}
          </p>
        ) : null}
        <form className="school-contact-form" onSubmit={(e) => void handleSubmit(e)}>
          <div className="school-contact-grid">
            <label className="school-contact-field">
              <span>Schulname *</span>
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                required
                maxLength={200}
                autoComplete="organization"
              />
            </label>
            <label className="school-contact-field">
              <span>Schulform *</span>
              <select
                value={schoolType}
                onChange={(e) => setSchoolType(e.target.value)}
                required
              >
                {SCHOOL_TYPE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <label className="school-contact-field school-contact-field-wide">
              <span>Anschrift *</span>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                required
                maxLength={500}
                autoComplete="street-address"
              />
            </label>
            <label className="school-contact-field">
              <span>Website</span>
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://"
                maxLength={300}
              />
            </label>
            {/* Honeypot — hidden from humans, bots often fill company_url */}
            <label className="school-contact-honeypot" aria-hidden="true">
              <span>Company URL</span>
              <input
                type="text"
                name="company_url"
                value={companyUrl}
                onChange={(e) => setCompanyUrl(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
              />
            </label>
            <label className="school-contact-field">
              <span>Ansprechpartner *</span>
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                required
                maxLength={160}
                autoComplete="name"
              />
            </label>
            <label className="school-contact-field">
              <span>Telefon *</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                maxLength={60}
                autoComplete="tel"
              />
            </label>
            <label className="school-contact-field">
              <span>E-Mail *</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                maxLength={254}
                autoComplete="email"
              />
            </label>
            <label className="school-contact-field">
              <span>IT-Admin (Name, optional)</span>
              <input
                type="text"
                value={itAdminName}
                onChange={(e) => setItAdminName(e.target.value)}
                maxLength={160}
              />
            </label>
            <label className="school-contact-field">
              <span>IT-Admin E-Mail</span>
              <input
                type="email"
                value={itAdminEmail}
                onChange={(e) => setItAdminEmail(e.target.value)}
                maxLength={254}
              />
            </label>
            <label className="school-contact-field">
              <span>IT-Admin Telefon</span>
              <input
                type="tel"
                value={itAdminPhone}
                onChange={(e) => setItAdminPhone(e.target.value)}
                maxLength={60}
              />
            </label>
            <label className="school-contact-field">
              <span>Nutzerzahl (geschätzt)</span>
              <input
                type="number"
                min={1}
                step={1}
                value={estimatedUsers}
                onChange={(e) => setEstimatedUsers(e.target.value)}
                placeholder="z. B. 120"
              />
            </label>
            <label className="school-contact-field">
              <span>Empfehler (für 100 € brutto Prämie)</span>
              <input
                type="text"
                value={referrerNote}
                onChange={(e) => setReferrerNote(e.target.value)}
                placeholder="Name oder Hinweis — Auszahlung nur manuell nach Freigabe"
                maxLength={300}
              />
            </label>
            <label className="school-contact-field school-contact-field-wide">
              <span>Freitext</span>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                maxLength={4000}
                placeholder="Kurz euer Bedarf oder Fragen"
              />
            </label>
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy}
          >
            {busy ? 'Sende…' : 'Anfrage absenden'}
          </button>
        </form>
      </section>

      <p className="plans-back">
        <Link to="/einstellungen" className="text-link">
          Zurück zu Einstellungen
        </Link>
      </p>
    </div>
  )
}
