import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { MessageCircle, Send } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { PageHeader } from '../components/PageHeader'
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_CATEGORY_LABELS,
  FEEDBACK_MESSAGE_MAX,
  FEEDBACK_MESSAGE_MIN,
  FEEDBACK_NAME_MAX,
  FEEDBACK_PAGE_CONTEXT_MAX,
  FEEDBACK_WHATSAPP_URL,
  submitFeedback,
  type FeedbackCategory,
} from '../feedback'

export function FeedbackPage() {
  const { user } = useAuth()
  const [category, setCategory] = useState<FeedbackCategory>('fehler')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pageContext, setPageContext] = useState('')
  const [message, setMessage] = useState('')
  /** Honeypot — leave empty; bots fill it. */
  const [companyUrl, setCompanyUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [emailPrefillDone, setEmailPrefillDone] = useState(false)

  useEffect(() => {
    if (emailPrefillDone) return
    const sessionEmail = user?.email?.trim()
    if (sessionEmail) {
      setEmail(sessionEmail)
      setEmailPrefillDone(true)
    }
  }, [user?.email, emailPrefillDone])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setSuccess(false)
    try {
      const result = await submitFeedback({
        companyUrl,
        input: {
          category,
          message,
          name,
          email,
          pageContext,
        },
      })
      if (!result.ok) {
        switch (result.reason) {
          case 'invalid_email':
            setError('Bitte eine gültige E-Mail-Adresse angeben.')
            break
          case 'validation':
            setError(
              `Bitte Nachricht prüfen (mindestens ${FEEDBACK_MESSAGE_MIN} Zeichen).`,
            )
            break
          case 'rate_limited':
            setError('Zu viele Anfragen. Bitte später erneut versuchen.')
            break
          case 'spam':
            setError('Anfrage abgelehnt.')
            break
          default:
            setError(
              'Feedback konnte nicht gesendet werden. Bitte später erneut versuchen oder WhatsApp nutzen.',
            )
        }
        return
      }
      setSuccess(true)
      setMessage('')
      setPageContext('')
      setName('')
      setCompanyUrl('')
    } catch {
      setError(
        'Feedback konnte nicht gesendet werden. Bitte später erneut versuchen oder WhatsApp nutzen.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        title="Feedback"
        subtitle="Sag uns, was gut läuft — und was besser werden soll"
      />

      <section className="panel">
        <h2 className="panel-title">Zwei Wege zu uns</h2>
        <p className="panel-meta">
          Nutze das Kontaktformular für strukturiertes Feedback per E-Mail, oder
          schreib uns direkt über WhatsApp Business — inkl. Screenshots.
        </p>
      </section>

      <section className="panel feedback-whatsapp-panel">
        <h2 className="panel-title">WhatsApp Business</h2>
        <p className="panel-meta">
          Für schnelles Feedback oder Screenshots erreichst du uns auch direkt
          per WhatsApp Business.
        </p>
        <a
          className="btn btn-secondary feedback-whatsapp-btn"
          href={FEEDBACK_WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle size={18} aria-hidden />
          Per WhatsApp schreiben
        </a>
      </section>

      <section className="panel">
        <h2 className="panel-title">Kontaktformular</h2>
        {success ? (
          <p className="panel-note" role="status">
            Danke — dein Feedback ist bei uns angekommen. Wir melden uns bei
            Bedarf.
          </p>
        ) : null}
        {error ? (
          <p className="auth-error" role="alert">
            {error}
          </p>
        ) : null}

        <form
          className="school-contact-form"
          onSubmit={(e) => void handleSubmit(e)}
        >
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

          <div className="school-contact-grid">
            <label className="school-contact-field">
              <span>Kategorie *</span>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as FeedbackCategory)
                }
                required
              >
                {FEEDBACK_CATEGORIES.map((id) => (
                  <option key={id} value={id}>
                    {FEEDBACK_CATEGORY_LABELS[id]}
                  </option>
                ))}
              </select>
            </label>

            <label className="school-contact-field">
              <span>Name (optional)</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={FEEDBACK_NAME_MAX}
                autoComplete="name"
              />
            </label>

            <label className="school-contact-field">
              <span>E-Mail für Rückfragen (optional)</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={254}
                autoComplete="email"
              />
            </label>

            <label className="school-contact-field">
              <span>Thema / Seite (optional)</span>
              <input
                type="text"
                value={pageContext}
                onChange={(e) => setPageContext(e.target.value)}
                maxLength={FEEDBACK_PAGE_CONTEXT_MAX}
                placeholder="z. B. Üben · Abschluss"
              />
            </label>

            <label className="school-contact-field school-contact-field-wide">
              <span>Nachricht *</span>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                minLength={FEEDBACK_MESSAGE_MIN}
                maxLength={FEEDBACK_MESSAGE_MAX}
                rows={6}
                placeholder="Was möchtest du uns mitteilen?"
              />
              <span className="feedback-char-count" aria-live="polite">
                {message.length} / {FEEDBACK_MESSAGE_MAX}
              </span>
            </label>
          </div>

          <button type="submit" className="btn btn-primary" disabled={busy}>
            <Send size={16} aria-hidden />
            {busy ? 'Sende…' : 'Feedback senden'}
          </button>
        </form>
      </section>

      <p className="plans-back">
        <Link to="/" className="text-link">
          Zurück zur App
        </Link>
        {' · '}
        <Link to="/einstellungen" className="text-link">
          Einstellungen
        </Link>
      </p>
    </div>
  )
}
