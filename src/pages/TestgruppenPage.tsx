import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { DemoBanner } from '../components/DemoBanner'
import { ModeBadge } from '../components/ModeBadge'
import { PageHeader } from '../components/PageHeader'
import { PlanBadge } from '../components/PlanBadge'
import { useEntitlement } from '../entitlements'
import {
  TEST_GROUP_ULTRA_MONTHS,
  activateTestGroup,
  assignMember,
  assignMemberByEmail,
  canManageAdminTestGroups,
  createTestGroup,
  listTestGroupMembers,
  listTestGroups,
  resolveTestGroupStatus,
  searchPlatformUsers,
  statusLabel,
  unassignMember,
  type PlatformUser,
  type TestGroup,
  type TestGroupMember,
} from '../testGroups'

function formatDeDate(iso: string | null): string {
  if (!iso) return '—'
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) return '—'
  return new Intl.DateTimeFormat('de-DE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Berlin',
  }).format(new Date(ms))
}

export function TestgruppenPage() {
  const { mode, user } = useAuth()
  const { refresh: refreshEntitlements } = useEntitlement()

  const [allowed, setAllowed] = useState(mode === 'local')
  const [accessChecked, setAccessChecked] = useState(mode === 'local')
  const [groups, setGroups] = useState<TestGroup[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [members, setMembers] = useState<TestGroupMember[]>([])
  const [users, setUsers] = useState<PlatformUser[]>([])
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [query, setQuery] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const selected = useMemo(
    () => groups.find((item) => item.id === selectedId) ?? null,
    [groups, selectedId],
  )

  const selectedStatus = selected
    ? resolveTestGroupStatus(selected)
    : null

  const reload = useCallback(async () => {
    const can = await canManageAdminTestGroups({ mode })
    setAllowed(can)
    setAccessChecked(true)
    if (!can) {
      setGroups([])
      setMembers([])
      setUsers([])
      setSelectedId(null)
      return
    }

    const nextGroups = await listTestGroups({ mode })
    if (!nextGroups.ok) {
      setError(nextGroups.message)
      setGroups([])
      setSelectedId(null)
      return
    }
    setGroups(nextGroups.data)
    setSelectedId((prev) => {
      if (prev && nextGroups.data.some((item) => item.id === prev)) return prev
      return nextGroups.data[0]?.id ?? null
    })

    const nextUsers = await searchPlatformUsers({ mode, query: '' })
    if (!nextUsers.ok) {
      setError(nextUsers.message)
      setUsers([])
      return
    }
    setUsers(nextUsers.data)
  }, [mode])

  useEffect(() => {
    void reload()
  }, [reload])

  useEffect(() => {
    if (!allowed || !selectedId) {
      setMembers([])
      return
    }
    void listTestGroupMembers({ mode, testGroupId: selectedId }).then((result) => {
      if (!result.ok) {
        setError(result.message)
        setMembers([])
        return
      }
      setMembers(result.data)
    })
  }, [allowed, mode, selectedId])

  async function handleSearch(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const result = await searchPlatformUsers({ mode, query })
      if (!result.ok) {
        setError(result.message)
        setUsers([])
        return
      }
      setUsers(result.data)
    } finally {
      setBusy(false)
    }
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const result = await createTestGroup({
        mode,
        name,
        notes,
        createdBy: user?.id ?? 'demo-admin',
      })
      if (!result.ok) {
        setError(result.message)
        return
      }
      setName('')
      setNotes('')
      setMessage(`Gruppe „${result.group.name}“ angelegt.`)
      setSelectedId(result.group.id)
      await reload()
    } finally {
      setBusy(false)
    }
  }

  async function handleAssignEmail(rawEmail = email) {
    if (!selectedId || !rawEmail.trim()) return
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const result = await assignMemberByEmail({
        mode,
        testGroupId: selectedId,
        email: rawEmail,
        assignedBy: user?.id ?? 'demo-admin',
      })
      if (!result.ok) {
        setError(result.message)
        return
      }
      setEmail('')
      setMessage('Mitglied per E-Mail zugewiesen.')
      const nextMembers = await listTestGroupMembers({ mode, testGroupId: selectedId })
      if (nextMembers.ok) setMembers(nextMembers.data)
      await refreshEntitlements()
    } finally {
      setBusy(false)
    }
  }

  async function handleAssignUser(userId: string) {
    if (!selectedId) return
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const result = await assignMember({
        mode,
        testGroupId: selectedId,
        userId,
        assignedBy: user?.id ?? 'demo-admin',
      })
      if (!result.ok) {
        setError(result.message)
        return
      }
      setMessage('Mitglied zugewiesen.')
      const nextMembers = await listTestGroupMembers({ mode, testGroupId: selectedId })
      if (nextMembers.ok) setMembers(nextMembers.data)
      await refreshEntitlements()
    } finally {
      setBusy(false)
    }
  }

  async function handleUnassign(userId: string) {
    if (!selectedId) return
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const result = await unassignMember({
        mode,
        testGroupId: selectedId,
        userId,
      })
      if (!result.ok) {
        setError(result.message)
        return
      }
      setMessage('Mitglied entfernt (nur Testgruppen-Ultra widerrufen).')
      const nextMembers = await listTestGroupMembers({ mode, testGroupId: selectedId })
      if (nextMembers.ok) setMembers(nextMembers.data)
      await refreshEntitlements()
    } finally {
      setBusy(false)
    }
  }

  async function handleActivate() {
    if (!selectedId) return
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const result = await activateTestGroup({ mode, testGroupId: selectedId })
      if (!result.ok) {
        setError(result.message)
        return
      }
      setMessage(
        `Ultra aktiviert für ${result.result.membersGranted} Mitglied(er) bis ${formatDeDate(result.result.ultraEndsAt)} (Europe/Berlin). Nicht über Stripe.`,
      )
      await reload()
      await refreshEntitlements()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page-stack">
      <DemoBanner />

      <PageHeader
        title="Testgruppen"
        subtitle="Plattform-Admin: Kohorten anlegen, Nutzer per E-Mail zuweisen, Ultra für 3 Monate"
        actions={
          <>
            <PlanBadge />
            <ModeBadge />
          </>
        }
      />

      {!accessChecked ? (
        <section className="panel">
          <p className="panel-meta">Zugriff wird geprüft…</p>
        </section>
      ) : !allowed ? (
        <section className="panel">
          <h2 className="panel-title">Nur für Plattform-Admins</h2>
          <p className="panel-meta">
            Testgruppen können nur von Plattform-Admins verwaltet werden.
            Ein Flow- oder Ultra-Tarif reicht dafür nicht.
          </p>
          <Link to="/einstellungen" className="btn btn-secondary">
            Zurück zu Einstellungen
          </Link>
        </section>
      ) : (
        <>
        <section className="panel test-groups-intro">
          <h2 className="panel-title">Einfache Kohorten</h2>
          <p className="panel-meta">
            Kein Schul-LMS: Plattform-Admins legen eine Testgruppe an, weisen
            registrierte Nutzer per E-Mail zu und aktivieren Ultra für{' '}
            {TEST_GROUP_ULTRA_MONTHS} Monate ab Aktivierung. Die Freischaltung
            läuft über die Entitlement-Quelle <code>test_group</code> —
            unabhängig von Stripe und unabhängig von einer Organisation.
          </p>
          {mode === 'local' ? (
            <p className="panel-meta" role="status">
              Demo-Modus: Daten in localStorage. Nach Aktivierung gilt Ultra für
              diese Preview-Sitzung bis zum Ablaufdatum.
            </p>
          ) : null}
        </section>

        <section className="panel">
          <h2 className="panel-title">Neue Testgruppe</h2>
          <form className="test-groups-form" onSubmit={(e) => void handleCreate(e)}>
            <label className="test-groups-field">
              <span>Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="z. B. Pilot Frühjahr"
                required
                maxLength={120}
              />
            </label>
            <label className="test-groups-field">
              <span>Notiz (optional)</span>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Kurzbeschreibung"
                maxLength={240}
              />
            </label>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={busy || !name.trim()}
            >
              Anlegen
            </button>
          </form>
        </section>

        <section className="panel">
          <h2 className="panel-title">Gruppen</h2>
          {groups.length === 0 ? (
            <p className="panel-meta">Noch keine Testgruppen.</p>
          ) : (
            <ul className="test-groups-list">
              {groups.map((group) => {
                const status = resolveTestGroupStatus(group)
                return (
                  <li key={group.id}>
                    <button
                      type="button"
                      className={
                        group.id === selectedId
                          ? 'btn btn-primary'
                          : 'btn btn-secondary'
                      }
                      onClick={() => setSelectedId(group.id)}
                    >
                      {group.name} · {statusLabel(status)}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        {selected ? (
          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">{selected.name}</h2>
              {selectedStatus ? (
                <span className={`panel-badge test-groups-status-${selectedStatus}`}>
                  {statusLabel(selectedStatus)}
                </span>
              ) : null}
            </div>
            {selected.notes ? (
              <p className="panel-meta">{selected.notes}</p>
            ) : null}
            <dl className="settings-dl">
              <div>
                <dt>Aktiviert</dt>
                <dd>{formatDeDate(selected.activatedAt)}</dd>
              </div>
              <div>
                <dt>Ultra bis</dt>
                <dd>{formatDeDate(selected.ultraEndsAt)}</dd>
              </div>
              <div>
                <dt>Quelle</dt>
                <dd>test_group (nicht Stripe)</dd>
              </div>
            </dl>

            <h3 className="test-groups-subtitle">Nutzer suchen</h3>
            <form className="test-groups-assign" onSubmit={(e) => void handleSearch(e)}>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="E-Mail suchen"
                aria-label="Registrierte Nutzer suchen"
              />
              <button type="submit" className="btn btn-secondary" disabled={busy}>
                Suchen
              </button>
            </form>
            {users.length === 0 ? (
              <p className="panel-meta">Keine Treffer.</p>
            ) : (
              <ul className="test-groups-members">
                {users.map((person) => (
                  <li key={person.userId}>
                    <span>
                      {person.email}
                      {person.createdAt
                        ? ` · seit ${formatDeDate(person.createdAt)}`
                        : ''}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={busy}
                      onClick={() => void handleAssignUser(person.userId)}
                    >
                      Zuweisen
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <h3 className="test-groups-subtitle">Direkt per E-Mail zuweisen</h3>
            <div className="test-groups-assign">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@beispiel.de"
                aria-label="E-Mail-Adresse zuweisen"
              />
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy || !email.trim()}
                onClick={() => void handleAssignEmail()}
              >
                Per E-Mail zuweisen
              </button>
              {selectedStatus === 'draft' ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy || members.length === 0}
                  onClick={() => void handleActivate()}
                >
                  Ultra aktivieren ({TEST_GROUP_ULTRA_MONTHS} Monate)
                </button>
              ) : null}
            </div>

            <h3 className="test-groups-subtitle">Mitglieder</h3>
            {members.length === 0 ? (
              <p className="panel-meta">Noch keine Mitglieder.</p>
            ) : (
              <ul className="test-groups-members">
                {members.map((member) => (
                  <li key={member.userId}>
                    <span>
                      {member.email ?? member.displayName ?? member.userId}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={busy}
                      onClick={() => void handleUnassign(member.userId)}
                    >
                      Entfernen
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {error ? (
          <p className="auth-error" role="alert">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="auth-info" role="status">
            {message}
          </p>
        ) : null}

        <p className="panel-meta">
          <Link to="/einstellungen">Zurück zu Einstellungen</Link>
          {' · '}
          <Link to="/plaene">Pläne</Link>
        </p>
        </>
      )}
    </div>
  )
}
