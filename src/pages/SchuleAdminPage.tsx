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
import {
  SCHOOL_REFERRAL_NO_AUTO_PAYOUT_NOTE,
  SCHOOL_REFERRAL_PRIZE_COPY,
  approveSchoolReferralPrize,
  formatPrizeAmountDe,
  listSchoolReferralPrizes,
  markSchoolReferralPaidOutside,
  markSchoolReferralPayment,
  prizeStatusLabel,
  rejectSchoolReferralPrize,
  type SchoolReferralPrize,
} from '../schoolReferral'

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
  const [prizes, setPrizes] = useState<SchoolReferralPrize[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedPrizeId, setSelectedPrizeId] = useState<string | null>(null)
  const [filter, setFilter] = useState<SchoolContactStatus | 'alle'>('alle')
  const [nextStatus, setNextStatus] = useState<SchoolContactStatus>('kontaktiert')
  const [statusNote, setStatusNote] = useState('')
  const [prizeNote, setPrizeNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [listBusy, setListBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)

  const selected = useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [items, selectedId],
  )

  const selectedPrize = useMemo(() => {
    if (selectedPrizeId) {
      return prizes.find((item) => item.id === selectedPrizeId) ?? null
    }
    if (selected) {
      return (
        prizes.find((item) => item.schoolContactId === selected.id) ?? null
      )
    }
    return prizes[0] ?? null
  }, [prizes, selectedPrizeId, selected])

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
        setPrizes([])
        setSelectedId(null)
        setSelectedPrizeId(null)
        return
      }
      const [contactsResult, prizesResult] = await Promise.all([
        listSchoolContacts({ mode }),
        listSchoolReferralPrizes({ mode }),
      ])
      if (!contactsResult.ok) {
        setListError(
          contactsResult.reason === 'forbidden'
            ? 'Kein Admin-Zugriff auf Schulkontakte.'
            : 'Liste konnte nicht geladen werden.',
        )
        setItems([])
        setSelectedId(null)
      } else {
        setItems(contactsResult.items)
        setSelectedId((prev) => {
          if (prev && contactsResult.items.some((item) => item.id === prev)) {
            return prev
          }
          return contactsResult.items[0]?.id ?? null
        })
      }
      if (!prizesResult.ok) {
        if (prizesResult.reason === 'forbidden') {
          setListError(
            (prev) =>
              prev ?? 'Kein Admin-Zugriff auf Schul-Empfehlungsprämien.',
          )
        }
        setPrizes([])
        setSelectedPrizeId(null)
      } else {
        setPrizes(prizesResult.items)
        setSelectedPrizeId((prev) => {
          if (prev && prizesResult.items.some((item) => item.id === prev)) {
            return prev
          }
          return prizesResult.items[0]?.id ?? null
        })
      }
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
      const linked = prizes.find((item) => item.schoolContactId === selected.id)
      if (linked) setSelectedPrizeId(linked.id)
    }
  }, [selected, prizes])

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

  async function handleMarkPayment(confirmed: boolean) {
    if (!selectedPrize) return
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const result = await markSchoolReferralPayment({
        mode,
        id: selectedPrize.id,
        confirmed,
        note: prizeNote,
        userId: user?.id ?? null,
      })
      if (!result.ok) {
        setError(
          result.reason === 'terminal_status'
            ? 'Prämie ist bereits abgeschlossen.'
            : result.reason === 'forbidden'
              ? 'Kein Admin-Zugriff.'
              : 'Zahlungsstatus konnte nicht gespeichert werden.',
        )
        return
      }
      setMessage(
        confirmed
          ? `Zahlung bestätigt → ${prizeStatusLabel(result.status)} (keine Auto-Auszahlung)`
          : `Zahlung zurückgesetzt → ${prizeStatusLabel(result.status)}`,
      )
      await reload()
    } finally {
      setBusy(false)
    }
  }

  async function handleApprovePrize() {
    if (!selectedPrize) return
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const result = await approveSchoolReferralPrize({
        mode,
        id: selectedPrize.id,
        note: prizeNote,
        userId: user?.id ?? null,
      })
      if (!result.ok) {
        setError(
          result.reason === 'not_eligible'
            ? 'Noch nicht freigabefähig — Vertrag + Zahlung erforderlich.'
            : result.reason === 'terminal_status'
              ? 'Prämie ist bereits abgeschlossen.'
              : result.reason === 'forbidden'
                ? 'Kein Admin-Zugriff.'
                : 'Freigabe fehlgeschlagen.',
        )
        return
      }
      setMessage(
        `Prämie ${formatPrizeAmountDe(result.prizeAmountCents)} brutto freigegeben — Auszahlung nur manuell außerhalb.`,
      )
      await reload()
    } finally {
      setBusy(false)
    }
  }

  async function handleRejectPrize() {
    if (!selectedPrize) return
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const result = await rejectSchoolReferralPrize({
        mode,
        id: selectedPrize.id,
        note: prizeNote,
        userId: user?.id ?? null,
      })
      if (!result.ok) {
        setError(
          result.reason === 'forbidden'
            ? 'Kein Admin-Zugriff.'
            : 'Ablehnung fehlgeschlagen.',
        )
        return
      }
      setMessage('Empfehlungsprämie abgelehnt.')
      await reload()
    } finally {
      setBusy(false)
    }
  }

  async function handlePaidOutside() {
    if (!selectedPrize) return
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const result = await markSchoolReferralPaidOutside({
        mode,
        id: selectedPrize.id,
        note: prizeNote,
        userId: user?.id ?? null,
      })
      if (!result.ok) {
        setError(
          result.reason === 'not_approved'
            ? 'Zuerst manuell freigeben, dann außerhalb auszahlen.'
            : result.reason === 'forbidden'
              ? 'Kein Admin-Zugriff.'
              : 'Markierung fehlgeschlagen.',
        )
        return
      }
      setMessage('Außerhalb ausgezahlt dokumentiert (kein Auto-Payout).')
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
        subtitle="Admin-Statuspipeline + Schul-Empfehlungsprämie"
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
            <p className="panel-meta">{SCHOOL_REFERRAL_PRIZE_COPY}</p>
            <p className="panel-meta">{SCHOOL_REFERRAL_NO_AUTO_PAYOUT_NOTE}</p>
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
            </section>
          ) : null}

          <section className="panel" id="schul-empfehlung">
            <div className="panel-header">
              <h2 className="panel-title">Schul-Empfehlungsprämie</h2>
              <span className="panel-badge">
                {formatPrizeAmountDe()} brutto
              </span>
            </div>
            <p className="panel-meta">{SCHOOL_REFERRAL_PRIZE_COPY}</p>
            <p className="panel-meta">{SCHOOL_REFERRAL_NO_AUTO_PAYOUT_NOTE}</p>

            {prizes.length === 0 ? (
              <p className="panel-meta">
                Noch keine Prämien — Anfragen mit Empfehler erzeugen einen
                Eintrag.
              </p>
            ) : (
              <ul className="school-contact-list">
                {prizes.map((prize) => (
                  <li key={prize.id}>
                    <button
                      type="button"
                      className={
                        prize.id === selectedPrize?.id
                          ? 'btn btn-primary'
                          : 'btn btn-secondary'
                      }
                      onClick={() => {
                        setSelectedPrizeId(prize.id)
                        setSelectedId(prize.schoolContactId)
                      }}
                    >
                      {prize.schoolName} · {prizeStatusLabel(prize.status)}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {selectedPrize ? (
              <>
                <dl className="settings-dl school-referral-dl">
                  <div>
                    <dt>Schule</dt>
                    <dd>{selectedPrize.schoolName}</dd>
                  </div>
                  <div>
                    <dt>Kontaktstatus</dt>
                    <dd>
                      {isContactStatus(selectedPrize.contactStatus)
                        ? statusLabel(selectedPrize.contactStatus)
                        : selectedPrize.contactStatus}
                    </dd>
                  </div>
                  <div>
                    <dt>Empfehler</dt>
                    <dd>{selectedPrize.referrerDisplay}</dd>
                  </div>
                  <div>
                    <dt>Prämie</dt>
                    <dd>
                      {formatPrizeAmountDe(selectedPrize.prizeAmountCents)}{' '}
                      brutto
                    </dd>
                  </div>
                  <div>
                    <dt>Zahlung (Schule)</dt>
                    <dd>
                      {selectedPrize.paymentConfirmed
                        ? `Bestätigt · ${formatDeDate(selectedPrize.paymentConfirmedAt)}`
                        : 'Noch nicht bestätigt'}
                    </dd>
                  </div>
                  <div>
                    <dt>Prämienstatus</dt>
                    <dd>{prizeStatusLabel(selectedPrize.status)}</dd>
                  </div>
                  <div>
                    <dt>Auto-Auszahlung</dt>
                    <dd>Nein — nur manuell außerhalb</dd>
                  </div>
                </dl>

                <label className="school-contact-field school-contact-field-wide">
                  <span>Notiz zur Prämie</span>
                  <input
                    type="text"
                    value={prizeNote}
                    onChange={(e) => setPrizeNote(e.target.value)}
                    maxLength={1000}
                    placeholder="z. B. Rechnung bezahlt / Freigabe geprüft"
                  />
                </label>

                <div className="school-referral-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={
                      busy ||
                      selectedPrize.status === 'approved' ||
                      selectedPrize.status === 'rejected' ||
                      selectedPrize.status === 'paid_outside'
                    }
                    onClick={() => void handleMarkPayment(true)}
                  >
                    Zahlung bestätigen
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={
                      busy ||
                      !selectedPrize.paymentConfirmed ||
                      selectedPrize.status === 'approved' ||
                      selectedPrize.status === 'rejected' ||
                      selectedPrize.status === 'paid_outside'
                    }
                    onClick={() => void handleMarkPayment(false)}
                  >
                    Zahlung zurücksetzen
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={busy || selectedPrize.status !== 'eligible'}
                    onClick={() => void handleApprovePrize()}
                  >
                    Prämie freigeben (manuell)
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={
                      busy ||
                      selectedPrize.status === 'approved' ||
                      selectedPrize.status === 'rejected' ||
                      selectedPrize.status === 'paid_outside'
                    }
                    onClick={() => void handleRejectPrize()}
                  >
                    Ablehnen
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={busy || selectedPrize.status !== 'approved'}
                    onClick={() => void handlePaidOutside()}
                  >
                    Außerhalb ausgezahlt
                  </button>
                </div>
              </>
            ) : null}
          </section>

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

function isContactStatus(value: string): value is SchoolContactStatus {
  return (SCHOOL_CONTACT_STATUSES as readonly string[]).includes(value)
}
