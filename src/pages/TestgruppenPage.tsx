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
  grantAdminUltra,
  grantAdminUltraByEmail,
  listAdminUltraGrants,
  listTestGroupMembers,
  listTestGroups,
  resolveTestGroupStatus,
  revokeAdminUltra,
  searchPlatformUsers,
  setMemberUltra,
  statusLabel,
  unassignMember,
  type AdminUltraGrant,
  type PlatformUser,
  type TestGroup,
  type TestGroupMember,
} from '../testGroups'
import { sendUltraGrantMail } from '../ultraGrantNotice'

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

function adminUltraStatusLabel(status: AdminUltraGrant['status']): string {
  switch (status) {
    case 'active':
      return 'Aktiv'
    case 'expired':
      return 'Abgelaufen'
    case 'revoked':
      return 'Widerrufen'
  }
}

export function TestgruppenPage() {
  const { mode, user, session } = useAuth()
  const { refresh: refreshEntitlements } = useEntitlement()

  const [allowed, setAllowed] = useState(mode === 'local')
  const [accessChecked, setAccessChecked] = useState(mode === 'local')
  const [groups, setGroups] = useState<TestGroup[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [members, setMembers] = useState<TestGroupMember[]>([])
  const [users, setUsers] = useState<PlatformUser[]>([])
  const [individualGrants, setIndividualGrants] = useState<AdminUltraGrant[]>([])
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [query, setQuery] = useState('')
  const [email, setEmail] = useState('')
  const [individualQuery, setIndividualQuery] = useState('')
  const [individualUsers, setIndividualUsers] = useState<PlatformUser[]>([])
  const [individualEmail, setIndividualEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [mailRetry, setMailRetry] = useState<
    { userId?: string; groupId?: string } | null
  >(null)

  const selected = useMemo(
    () => groups.find((item) => item.id === selectedId) ?? null,
    [groups, selectedId],
  )

  const selectedStatus = selected
    ? resolveTestGroupStatus(selected)
    : null

  const ultraMemberCount = members.filter((item) => item.grantUltra).length

  async function notifyUnlockMail(request: { userId?: string; groupId?: string }) {
    if (mode !== 'supabase') return
    const mailRequest =
      request.groupId && request.userId
        ? { groupId: request.groupId, userId: request.userId }
        : request.groupId
          ? { groupId: request.groupId }
          : request.userId
            ? { userId: request.userId }
            : null
    if (!mailRequest) {
      setError('Ultra ist aktiv, die E-Mail konnte nicht gesendet werden.')
      return
    }
    const mail = await sendUltraGrantMail({
      mode,
      accessToken: session?.access_token ?? null,
      request: mailRequest,
    })
    if (!mail.ok) {
      setMailRetry(request)
      setError(mail.message)
      return
    }
    setMailRetry(null)
  }

  const reloadIndividuals = useCallback(async () => {
    const next = await listAdminUltraGrants({ mode })
    if (!next.ok) {
      setError(next.message)
      setIndividualGrants([])
      return
    }
    setIndividualGrants(next.data)
  }, [mode])

  const reload = useCallback(async () => {
    const can = await canManageAdminTestGroups({ mode })
    setAllowed(can)
    setAccessChecked(true)
    if (!can) {
      setGroups([])
      setMembers([])
      setUsers([])
      setIndividualUsers([])
      setIndividualGrants([])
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
      setIndividualUsers([])
      return
    }
    setUsers(nextUsers.data)
    setIndividualUsers(nextUsers.data)
    await reloadIndividuals()
  }, [mode, reloadIndividuals])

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

  async function refreshMembers() {
    if (!selectedId) return
    const nextMembers = await listTestGroupMembers({ mode, testGroupId: selectedId })
    if (nextMembers.ok) setMembers(nextMembers.data)
  }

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

  async function handleIndividualSearch(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const result = await searchPlatformUsers({ mode, query: individualQuery })
      if (!result.ok) {
        setError(result.message)
        setIndividualUsers([])
        return
      }
      setIndividualUsers(result.data)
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

  async function handleAssignEmail(grantUltra: boolean, rawEmail = email) {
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
        grantUltra,
      })
      if (!result.ok) {
        setError(result.message)
        return
      }
      setEmail('')
      setMessage(
        grantUltra
          ? 'Mitglied per E-Mail zugewiesen (mit Ultra).'
          : 'Mitglied per E-Mail zugewiesen (ohne Ultra).',
      )
      if (result.ultraGranted && selectedStatus === 'active') {
        if (!result.userId) {
          setError('Ultra ist aktiv, die E-Mail konnte nicht gesendet werden.')
        } else {
          await notifyUnlockMail({ groupId: selectedId, userId: result.userId })
        }
      }
      await refreshMembers()
      await refreshEntitlements()
    } finally {
      setBusy(false)
    }
  }

  async function handleAssignUser(userId: string, grantUltra: boolean) {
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
        grantUltra,
      })
      if (!result.ok) {
        setError(result.message)
        return
      }
      setMessage(
        grantUltra
          ? 'Mitglied zugewiesen (mit Ultra).'
          : 'Mitglied zugewiesen (ohne Ultra).',
      )
      if (result.ultraGranted && selectedStatus === 'active') {
        await notifyUnlockMail({ groupId: selectedId, userId: result.userId })
      }
      await refreshMembers()
      await refreshEntitlements()
    } finally {
      setBusy(false)
    }
  }

  async function handleToggleUltra(userId: string, grantUltra: boolean) {
    if (!selectedId) return
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const result = await setMemberUltra({
        mode,
        testGroupId: selectedId,
        userId,
        grantUltra,
      })
      if (!result.ok) {
        setError(result.message)
        return
      }
      setMessage(
        grantUltra
          ? 'Ultra für dieses Gruppenmitglied aktiviert. Andere Quellen bleiben unberührt.'
          : 'Gruppen-Ultra für dieses Mitglied widerrufen. Andere Quellen bleiben unberührt.',
      )
      if (result.ultraGranted && selectedStatus === 'active') {
        await notifyUnlockMail({ groupId: selectedId, userId })
      }
      await refreshMembers()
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
      await refreshMembers()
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
      await notifyUnlockMail({ groupId: selectedId })
      await reload()
      await refreshMembers()
      await refreshEntitlements()
    } finally {
      setBusy(false)
    }
  }

  async function handleGrantIndividualEmail() {
    if (!individualEmail.trim()) return
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const result = await grantAdminUltraByEmail({
        mode,
        email: individualEmail,
        grantedBy: user?.id ?? 'demo-admin',
      })
      if (!result.ok) {
        setError(result.message)
        return
      }
      setIndividualEmail('')
      setMessage(
        result.alreadyActive
          ? 'Dieses Konto hat bereits eine aktive individuelle Ultra-Freischaltung. Die Laufzeit wurde nicht verlängert.'
          : `Individuelle Ultra-Freischaltung für ${TEST_GROUP_ULTRA_MONTHS} Monate gesetzt.`,
      )
      if (!result.alreadyActive) {
        if (!result.userId) {
          setError('Ultra ist aktiv, die E-Mail konnte nicht gesendet werden.')
        } else {
          await notifyUnlockMail({ userId: result.userId })
        }
      }
      await reloadIndividuals()
      await refreshEntitlements()
    } finally {
      setBusy(false)
    }
  }

  async function handleGrantIndividualUser(userId: string) {
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const result = await grantAdminUltra({
        mode,
        userId,
        grantedBy: user?.id ?? 'demo-admin',
      })
      if (!result.ok) {
        setError(result.message)
        return
      }
      setMessage(
        result.alreadyActive
          ? 'Dieses Konto hat bereits eine aktive individuelle Ultra-Freischaltung. Die Laufzeit wurde nicht verlängert.'
          : `Individuelle Ultra-Freischaltung für ${TEST_GROUP_ULTRA_MONTHS} Monate gesetzt.`,
      )
      if (!result.alreadyActive) {
        await notifyUnlockMail({ userId: result.userId })
      }
      await reloadIndividuals()
      await refreshEntitlements()
    } finally {
      setBusy(false)
    }
  }

  async function handleRevokeIndividual(userId: string) {
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const result = await revokeAdminUltra({ mode, userId })
      if (!result.ok) {
        setError(result.message)
        return
      }
      setMessage(
        'Individuelle Ultra-Freischaltung widerrufen. Stripe, Empfehlungen und Testgruppen bleiben unberührt.',
      )
      await reloadIndividuals()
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
        subtitle="Plattform-Admin: Ultra einzeln oder in Kohorten für 3 Monate freischalten"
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
          <h2 className="panel-title">Ultra-Freischaltung</h2>
          <p className="panel-meta">
            Plattform-Admins können Ultra einzeln für ein registriertes Konto
            freischalten oder in einer Testgruppe pro Mitglied wählen. Die
            Laufzeit beträgt {TEST_GROUP_ULTRA_MONTHS} Monate. Individuelle
            Freischaltungen nutzen die Quelle <code>admin_grant</code>, Gruppen
            die Quelle <code>test_group</code> — unabhängig von Stripe und
            unabhängig voneinander.
          </p>
          {mode === 'local' ? (
            <p className="panel-meta" role="status">
              Demo-Modus: Daten in localStorage. Nach Aktivierung gilt Ultra für
              diese Preview-Sitzung bis zum Ablaufdatum.
            </p>
          ) : null}
        </section>

        <section className="panel">
          <h2 className="panel-title">Einzelne Ultra-Freischaltung</h2>
          <p className="panel-meta">
            Registriertes Konto per E-Mail oder Suche wählen. Erneutes
            Freischalten eines aktiven Kontos verlängert die Laufzeit nicht.
            Nach Ablauf oder Widerruf gilt wieder die volle Dauer.
          </p>

          <h3 className="test-groups-subtitle">Konto suchen</h3>
          <form
            className="test-groups-assign"
            onSubmit={(e) => void handleIndividualSearch(e)}
          >
            <input
              type="search"
              value={individualQuery}
              onChange={(e) => setIndividualQuery(e.target.value)}
              placeholder="E-Mail suchen"
              aria-label="Registrierte Nutzer für Einzelfreischaltung suchen"
            />
            <button type="submit" className="btn btn-secondary" disabled={busy}>
              Suchen
            </button>
          </form>
          {individualUsers.length === 0 ? (
            <p className="panel-meta">Keine Treffer.</p>
          ) : (
            <ul className="test-groups-members">
              {individualUsers.map((person) => (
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
                    onClick={() => void handleGrantIndividualUser(person.userId)}
                  >
                    Ultra freischalten
                  </button>
                </li>
              ))}
            </ul>
          )}

          <h3 className="test-groups-subtitle">Direkt per E-Mail</h3>
          <div className="test-groups-assign">
            <input
              type="email"
              value={individualEmail}
              onChange={(e) => setIndividualEmail(e.target.value)}
              placeholder="name@beispiel.de"
              aria-label="E-Mail für individuelle Ultra-Freischaltung"
            />
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || !individualEmail.trim()}
              onClick={() => void handleGrantIndividualEmail()}
            >
              Ultra freischalten
            </button>
          </div>

          <h3 className="test-groups-subtitle">Einzeln freigeschaltete Konten</h3>
          {individualGrants.length === 0 ? (
            <p className="panel-meta">Noch keine individuellen Freischaltungen.</p>
          ) : (
            <ul className="test-groups-members">
              {individualGrants.map((grant) => (
                <li key={grant.userId}>
                  <span>
                    {grant.email}
                    {' · '}
                    {adminUltraStatusLabel(grant.status)}
                    {' · '}
                    {formatDeDate(grant.startsAt)}
                    {' – '}
                    {formatDeDate(grant.endsAt)}
                  </span>
                  {grant.status === 'active' ? (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={busy}
                      onClick={() => void handleRevokeIndividual(grant.userId)}
                    >
                      Ultra widerrufen
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={busy}
                      onClick={() => void handleGrantIndividualUser(grant.userId)}
                    >
                      Erneut freischalten
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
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
                    <span className="test-groups-choice">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={busy}
                        onClick={() => void handleAssignUser(person.userId, false)}
                      >
                        Ohne Ultra
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={busy}
                        onClick={() => void handleAssignUser(person.userId, true)}
                      >
                        Mit Ultra
                      </button>
                    </span>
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
                onClick={() => void handleAssignEmail(false)}
              >
                Ohne Ultra zuweisen
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy || !email.trim()}
                onClick={() => void handleAssignEmail(true)}
              >
                Mit Ultra zuweisen
              </button>
              {selectedStatus === 'draft' ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy || ultraMemberCount === 0}
                  onClick={() => void handleActivate()}
                >
                  Ultra aktivieren ({TEST_GROUP_ULTRA_MONTHS} Monate)
                </button>
              ) : null}
            </div>
            {selectedStatus === 'draft' && members.length > 0 && ultraMemberCount === 0 ? (
              <p className="panel-meta">
                Mindestens ein Mitglied muss für Ultra markiert sein, bevor die
                Gruppe aktiviert werden kann.
              </p>
            ) : null}

            <h3 className="test-groups-subtitle">Mitglieder</h3>
            {members.length === 0 ? (
              <p className="panel-meta">Noch keine Mitglieder.</p>
            ) : (
              <ul className="test-groups-members">
                {members.map((member) => (
                  <li key={member.userId}>
                    <span>
                      {member.email ?? member.displayName ?? member.userId}
                      {' · '}
                      {member.grantUltra ? 'Ultra vorgesehen' : 'ohne Ultra'}
                      {member.ultraActive ? ' · Ultra aktiv' : ''}
                    </span>
                    <span className="test-groups-choice">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={busy}
                        onClick={() =>
                          void handleToggleUltra(member.userId, !member.grantUltra)
                        }
                      >
                        {member.grantUltra ? 'Ultra entfernen' : 'Ultra geben'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={busy}
                        onClick={() => void handleUnassign(member.userId)}
                      >
                        Entfernen
                      </button>
                    </span>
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
        {mailRetry ? (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={() => {
              setBusy(true)
              setError(null)
              void notifyUnlockMail(mailRetry).finally(() => setBusy(false))
            }}
          >
            E-Mail erneut senden
          </button>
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
