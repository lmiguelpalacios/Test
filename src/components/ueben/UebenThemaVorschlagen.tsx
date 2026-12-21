import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useAccounting } from '../../accounting/AccountingContext'
import { useAuth } from '../../auth/AuthContext'
import { UEBEN_HUB_PATH } from '../../learning/uebenHub'
import {
  canManageTopicSuggestions,
  findTopicDuplicateHint,
  listAllTopicSuggestions,
  listOwnTopicSuggestions,
  submitTopicSuggestion,
  TOPIC_CATEGORY_LABELS,
  TOPIC_DESCRIPTION_MAX,
  TOPIC_LEVEL_LABELS,
  TOPIC_STATUS_LABELS,
  TOPIC_SUGGESTION_CATEGORIES,
  TOPIC_SUGGESTION_LEVELS,
  TOPIC_SUGGESTION_STATUSES,
  TOPIC_TITLE_MAX,
  topicDuplicateHintText,
  topicStatusLabel,
  updateTopicSuggestionTriage,
  validateTopicSuggestionInput,
  type TopicSuggestion,
  type TopicSuggestionStatus,
} from '../../topicSuggestions'
import { DemoBanner } from '../DemoBanner'
import { PageHeader } from '../PageHeader'

const EMPTY_FORM = {
  category: 'buchungssaetze',
  title: '',
  description: '',
  targetLevel: '',
}

export function UebenThemaVorschlagen() {
  const { persistWarning } = useAccounting()
  const { mode, user } = useAuth()
  const userId = user?.id ?? null
  const [form, setForm] = useState(EMPTY_FORM)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [mine, setMine] = useState<TopicSuggestion[]>([])
  const [adminRows, setAdminRows] = useState<TopicSuggestion[]>([])
  const [isAdmin, setIsAdmin] = useState(false)
  const [showAdmin, setShowAdmin] = useState(false)
  const [adminFilter, setAdminFilter] = useState('')

  const duplicateHint = useMemo(
    () => findTopicDuplicateHint(form.title),
    [form.title],
  )

  const reload = useCallback(async () => {
    const own = await listOwnTopicSuggestions({ mode, userId })
    if (own.ok) setMine(own.suggestions)
    const admin = await canManageTopicSuggestions({ mode })
    setIsAdmin(admin)
    if (admin && showAdmin) {
      const listed = await listAllTopicSuggestions({
        mode,
        status: adminFilter || null,
      })
      if (listed.ok) setAdminRows(listed.suggestions)
    }
  }, [mode, userId, showAdmin, adminFilter])

  useEffect(() => {
    void reload()
  }, [reload])

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setMessage(null)
    const validation = validateTopicSuggestionInput(form)
    if (validation) {
      setBusy(false)
      setError(
        validation === 'invalid_category'
          ? 'Bitte einen gültigen Bereich wählen.'
          : validation === 'invalid_title'
            ? 'Der Titel braucht 4 bis 120 Zeichen.'
            : validation === 'invalid_description'
              ? 'Die Beschreibung braucht 10 bis 1500 Zeichen.'
              : 'Bitte prüfe die Eingaben.',
      )
      return
    }
    const result = await submitTopicSuggestion({
      mode,
      userId,
      input: form,
    })
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setForm(EMPTY_FORM)
    setMessage('Vorschlag eingereicht. Du siehst den Stand unten in deiner Liste.')
    await reload()
  }

  return (
    <div className="page-stack">
      <DemoBanner detail={persistWarning} />
      <PageHeader
        title="Thema vorschlagen"
        subtitle="Fehlt ein Übungsthema? Schick einen Wunsch — wir prüfen ihn und bauen passende Aufgaben."
        actions={
          <Link to={UEBEN_HUB_PATH} className="btn btn-secondary">
            <ArrowLeft size={16} aria-hidden />
            Alle Übungsbereiche
          </Link>
        }
      />

      {mode === 'local' ? (
        <p className="form-hint topic-suggest-local-note">
          Demo-Modus: Vorschläge bleiben in diesem Browser und gehen nicht an ein
          Online-Backend.
        </p>
      ) : null}

      <section className="surface-block" aria-label="Themenvorschlag senden">
        <header className="surface-header">
          <h2 className="surface-title">Dein Themenwunsch</h2>
        </header>
        <form className="topic-suggest-form" onSubmit={(event) => void onSubmit(event)}>
          <label className="topic-suggest-field">
            <span>Bereich / Kategorie</span>
            <select
              name="category"
              value={form.category}
              onChange={(event) =>
                setForm((current) => ({ ...current, category: event.target.value }))
              }
            >
              {TOPIC_SUGGESTION_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {TOPIC_CATEGORY_LABELS[category]}
                </option>
              ))}
            </select>
          </label>

          <label className="topic-suggest-field">
            <span>Titel des Themas</span>
            <input
              name="title"
              value={form.title}
              maxLength={TOPIC_TITLE_MAX}
              placeholder="Rückstellungen bilden und auflösen"
              onChange={(event) =>
                setForm((current) => ({ ...current, title: event.target.value }))
              }
            />
            <span className="topic-suggest-count">
              {form.title.trim().length} / {TOPIC_TITLE_MAX}
            </span>
          </label>

          {duplicateHint ? (
            <p className="topic-suggest-hint" role="status">
              {topicDuplicateHintText()}{' '}
              <Link to={duplicateHint.href}>{duplicateHint.title}</Link>
            </p>
          ) : null}

          <label className="topic-suggest-field">
            <span>Beschreibung / Wunsch</span>
            <textarea
              name="description"
              rows={5}
              maxLength={TOPIC_DESCRIPTION_MAX}
              placeholder="Was möchtest du üben oder besser verstehen?"
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
            />
            <span className="topic-suggest-count">
              {form.description.trim().length} / {TOPIC_DESCRIPTION_MAX}
            </span>
          </label>

          <label className="topic-suggest-field">
            <span>Schwierigkeitsgrad (optional)</span>
            <select
              name="targetLevel"
              value={form.targetLevel}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  targetLevel: event.target.value,
                }))
              }
            >
              <option value="">Keine Angabe</option>
              {TOPIC_SUGGESTION_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {TOPIC_LEVEL_LABELS[level]}
                </option>
              ))}
            </select>
          </label>

          {error ? <p className="form-alert error">{error}</p> : null}
          {message ? <p className="form-alert success">{message}</p> : null}

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              Thema vorschlagen
            </button>
          </div>
        </form>
      </section>

      <section className="surface-block" aria-label="Meine Themenvorschläge">
        <header className="surface-header">
          <h2 className="surface-title">Meine Vorschläge</h2>
        </header>
        {mine.length === 0 ? (
          <p className="panel-note">Noch keine eigenen Vorschläge.</p>
        ) : (
          <ul className="topic-suggest-list">
            {mine.map((row) => (
              <li key={row.id} className="topic-suggest-item">
                <div>
                  <p className="topic-suggest-item-title">{row.title}</p>
                  <p className="topic-suggest-item-meta">
                    {TOPIC_CATEGORY_LABELS[row.category]}
                    {row.targetLevel
                      ? ` · ${TOPIC_LEVEL_LABELS[row.targetLevel]}`
                      : ''}
                  </p>
                </div>
                <span className={`status-badge topic-status-${row.status}`}>
                  {topicStatusLabel(row.status)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {isAdmin ? (
        <section className="surface-block" aria-label="Triage für Plattform-Admins">
          <header className="surface-header">
            <h2 className="surface-title">Alle Vorschläge prüfen</h2>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowAdmin((value) => !value)}
            >
              {showAdmin ? 'Triage ausblenden' : 'Triage öffnen'}
            </button>
          </header>
          {showAdmin ? (
            <AdminTriagePanel
              rows={adminRows}
              filter={adminFilter}
              onFilter={setAdminFilter}
              onSaved={() => void reload()}
              mode={mode}
            />
          ) : (
            <p className="panel-note">
              Als Plattform-Admin kannst du Status, Notizen und Duplikat-Verweise setzen.
            </p>
          )}
        </section>
      ) : null}
    </div>
  )
}

function AdminTriagePanel({
  rows,
  filter,
  onFilter,
  onSaved,
  mode,
}: {
  rows: TopicSuggestion[]
  filter: string
  onFilter: (value: string) => void
  onSaved: () => void
  mode: 'local' | 'supabase'
}) {
  return (
    <div className="topic-suggest-admin">
      <label className="topic-suggest-field">
        <span>Status filtern</span>
        <select value={filter} onChange={(event) => onFilter(event.target.value)}>
          <option value="">Alle</option>
          {TOPIC_SUGGESTION_STATUSES.map((status) => (
            <option key={status} value={status}>
              {TOPIC_STATUS_LABELS[status]}
            </option>
          ))}
        </select>
      </label>
      {rows.length === 0 ? (
        <p className="panel-note">Keine Vorschläge in dieser Ansicht.</p>
      ) : (
        <ul className="topic-suggest-list">
          {rows.map((row) => (
            <AdminTriageRow
              key={row.id}
              row={row}
              mode={mode}
              onSaved={onSaved}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

function AdminTriageRow({
  row,
  mode,
  onSaved,
}: {
  row: TopicSuggestion
  mode: 'local' | 'supabase'
  onSaved: () => void
}) {
  const [status, setStatus] = useState<TopicSuggestionStatus>(row.status)
  const [notes, setNotes] = useState(row.triageNotes ?? '')
  const [duplicateOf, setDuplicateOf] = useState(row.duplicateOf ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    setBusy(true)
    setError(null)
    const result = await updateTopicSuggestionTriage({
      mode,
      id: row.id,
      status,
      triageNotes: notes,
      duplicateOf,
    })
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    onSaved()
  }

  return (
    <li className="topic-suggest-item topic-suggest-admin-item">
      <div>
        <p className="topic-suggest-item-title">{row.title}</p>
        <p className="topic-suggest-item-meta">{row.description}</p>
        <div className="topic-suggest-admin-fields">
          <label className="topic-suggest-field">
            <span>Status</span>
            <select
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as TopicSuggestionStatus)
              }
            >
              {TOPIC_SUGGESTION_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {TOPIC_STATUS_LABELS[value]}
                </option>
              ))}
            </select>
          </label>
          <label className="topic-suggest-field">
            <span>Triage-Notiz</span>
            <input
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </label>
          <label className="topic-suggest-field">
            <span>Duplikat von</span>
            <input
              value={duplicateOf}
              onChange={(event) => setDuplicateOf(event.target.value)}
              placeholder="z. B. abschreibung-rueckstellung"
            />
          </label>
        </div>
        {error ? <p className="form-alert error">{error}</p> : null}
        <button
          type="button"
          className="btn btn-secondary"
          disabled={busy}
          onClick={() => void save()}
        >
          Triage speichern
        </button>
      </div>
    </li>
  )
}
