import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { DemoBanner } from '../components/DemoBanner'
import { ModeBadge } from '../components/ModeBadge'
import { PageHeader } from '../components/PageHeader'
import { PlanBadge } from '../components/PlanBadge'
import {
  CONTRACTS_OUTSIDE_NOTE,
  SCHOOL_CONTACT_STATUSES,
  canManageSchoolContacts,
  listSchoolContacts,
  statusLabel,
  updateSchoolContactStatus,
  type SchoolContactRequest,
  type SchoolContactStatus,
} from '../schoolContact'

function formatDeDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) return '—'
  return new Intl.DateTimeFormat('de-DE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Berlin',
  }).format(new Date(ms))
}

export function SchuleAdminPage() {
  const { mode, user } = useAuth()
  const [allowed, setAllowed] = useState(mode === 'local')
  const [items, setItems] = useState<SchoolContactRequest[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [filter, setFilter] = useState<SchoolContactStatus | 'alle'>('alle')
  const [nextStatus, setNextStatus] = useState<SchoolContactStatus>('kontaktiert')
  const [statusNote, setStatusNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [listBusy, setListBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)

  const selected = useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [items, selectedId],
  )

  const filtered = useMemo(() => {
    if (filter === 'alle') return items
    return items.filter((item) => item.status === filter)
  }, [items, filter])

  const reload = useCallback(async () => {
    setListBusy(true)
    setListError(null)
    try {
      const can = await canManageSchoolContacts({ mode })
      setAllowed(can)
      if (!can) {
        setItems([])
        setSelectedId(null)
        return
      }
      const result = await listSchoolContacts({ mode })
      if (!result.ok) {
        setListError(
          result.reason === 'forbidden'
            ? 'Kein Admin-Zugriff auf Schulkontakte.'
            : 'Liste konnte nicht geladen werden.',
        )
        setItems([])
        setSelectedId(null)
        return
      }
      setItems(result.items)
      setSelectedId((prev) => {
        if (prev && result.items.some((item) => item.id === prev)) return prev
        return result.items[0]?.id ?? null
      })
    } finally {
      setListBusy(false)
    }
  }, [mode])

  useEffect(() => {
    void reload()
  }, [reload])

  useEffect(() => {
    if (selected) {
      setNextStatus(
        selected.status === 'abgelehnt' ? 'neu' : selected.status,
      )
      setStatusNote(selected.statusNote ?? '')
    }
  }, [selected])

  async function handleStatusUpdate() {
    if (!selected) return
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const result = await updateSchoolContactStatus({
        mode,
        id: selected.id,
        status: nextStatus,
        note: statusNote,
        userId: user?.id ?? null,
      })
      if (!result.ok) {
        setError(
          result.reason === 'forbidden'
            ? 'Kein Admin-Zugriff.'
            : 'Status konnte nicht gespeichert werden.',
        )
        return
      }
      setMessage(
        `Status: ${statusLabel(result.fromStatus)} → ${statusLabel(result.status)}`,
      )
      await reload()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page-stack">
      <DemoBanner />

      <PageHeader
        title="Schulkontakte"
        subtitle="Admin-Statuspipeline — Verträge bleiben manuell außerhalb"
        actions={
          <>
            <PlanBadge />
            <ModeBadge />
          </>
        }
      />

      {!allowed ? (
        <section className="panel">
          <h2 className="panel-title">Kein Admin-Zugriff</h2>
          <p className="panel-meta">
            Nur Plattform-Admins (nicht Org-Owner) bzw. Demo-Admin können die
            Statuspipeline sehen. Einreichungen bleiben geschützt.
          </p>
          <Link to="/schule" className="btn btn-secondary">
            Zum Kontaktformular
          </Link>
        </section>
      ) : (
        <>
          <section className="panel">
            <h2 className="panel-title">Pipeline</h2>
            <p className="panel-meta">{CONTRACTS_OUTSIDE_NOTE}</p>
            <p className="panel-meta">
              Status: Neu → Kontaktiert → In Verhandlung → Vertrag abgeschlossen
              / Abgelehnt. Kein Schul-LMS.
            </p>
            <Link to="/schule" className="text-link">
              Kontaktformular öffnen
            </Link>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Anfragen</h2>
              <label className="school-contact-filter">
                <span className="visually-hidden">Filter</span>
                <select
                  value={filter}
                  onChange={(e) =>
                    setFilter(e.target.value as SchoolContactStatus | 'alle')
                  }
                >
                  <option value="alle">Alle</option>
                  {SCHOOL_CONTACT_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {statusLabel(status)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {listError ? (
              <p className="auth-error" role="alert">
                {listError}
              </p>
            ) : listBusy ? (
              <p className="panel-meta">Lade Anfragen…</p>
            ) : filtered.length === 0 ? (
              <p className="panel-meta">Noch keine Anfragen in diesem Filter.</p>
            ) : (
              <ul className="school-contact-list">
                {filtered.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={
                        item.id === selectedId
                          ? 'btn btn-primary'
                          : 'btn btn-secondary'
                      }
                      onClick={() => setSelectedId(item.id)}
                    >
                      {item.schoolName} · {statusLabel(item.status)}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {selected && !listError ? (
            <section className="panel">
              <div className="panel-header">
                <h2 className="panel-title">{selected.schoolName}</h2>
                <span className="panel-badge">
                  {statusLabel(selected.status)}
                </span>
              </div>
              <dl className="settings-dl">
                <div>
                  <dt>Schulform</dt>
                  <dd>{selected.schoolType}</dd>
                </div>
                <div>
                  <dt>Anschrift</dt>
                  <dd>{selected.address}</dd>
                </div>
                <div>
                  <dt>Website</dt>
                  <dd>{selected.website || '—'}</dd>
                </div>
                <div>
                  <dt>Ansprechpartner</dt>
                  <dd>
                    {selected.contactName} · {selected.phone} · {selected.email}
                  </dd>
                </div>
                <div>
                  <dt>IT-Admin</dt>
                  <dd>
                    {selected.itAdminName || selected.itAdminEmail
                      ? [
                          selected.itAdminName,
                          selected.itAdminEmail,
                          selected.itAdminPhone,
                        ]
                          .filter(Boolean)
                          .join(' · ')
                      : '—'}
                  </dd>
                </div>
                <div>
                  <dt>Nutzerzahl</dt>
                  <dd>{selected.estimatedUsers ?? '—'}</dd>
                </div>
                <div>
                  <dt>Empfehler</dt>
                  <dd>{selected.referrerNote || '—'}</dd>
                </div>
                <div>
                  <dt>Freitext</dt>
                  <dd>{selected.message || '—'}</dd>
                </div>
                <div>
                  <dt>Eingegangen</dt>
                  <dd>{formatDeDate(selected.createdAt)}</dd>
                </div>
                <div>
                  <dt>Status geändert</dt>
                  <dd>{formatDeDate(selected.statusChangedAt)}</dd>
                </div>
              </dl>

              <div className="school-contact-status-form">
                <label className="school-contact-field">
                  <span>Neuer Status</span>
                  <select
                    value={nextStatus}
                    onChange={(e) =>
                      setNextStatus(e.target.value as SchoolContactStatus)
                    }
                  >
                    {SCHOOL_CONTACT_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {statusLabel(status)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="school-contact-field school-contact-field-wide">
                  <span>Notiz</span>
                  <input
                    type="text"
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    maxLength={1000}
                    placeholder="z. B. Rückruf vereinbart"
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy}
                  onClick={() => void handleStatusUpdate()}
                >
                  {busy ? 'Speichere…' : 'Status speichern'}
                </button>
              </div>
              {message ? (
                <p className="panel-note" role="status">
                  {message}
                </p>
              ) : null}
              {error ? (
                <p className="auth-error" role="alert">
                  {error}
                </p>
              ) : null}
            </section>
          ) : null}
        </>
      )}

      <p className="plans-back">
        <Link to="/einstellungen" className="text-link">
          Zurück zu Einstellungen
        </Link>
      </p>
    </div>
  )
}
