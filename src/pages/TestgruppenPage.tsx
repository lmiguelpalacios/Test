import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useOrg } from '../auth/OrgContext'
import { DemoBanner } from '../components/DemoBanner'
import { ModeBadge } from '../components/ModeBadge'
import { PageHeader } from '../components/PageHeader'
import { PlanBadge } from '../components/PlanBadge'
import { UpgradeCallout, useEntitlement } from '../entitlements'
import {
  TEST_GROUP_ULTRA_MONTHS,
  activateTestGroup,
  assignMember,
  createTestGroup,
  listOrgRoster,
  listTestGroupMembers,
  listTestGroups,
  resolveTestGroupStatus,
  statusLabel,
  unassignMember,
  type OrgRosterEntry,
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
  const { activeOrganizationId, activeMembership } = useOrg()
  const { canAccess, refresh: refreshEntitlements } = useEntitlement()
  // Preview/demo: allow the admin UI without a paid Flow seat so QA can
  // create → assign → activate. Online still requires Flow+ via the matrix.
  const unlocked = canAccess('test_groups') || mode === 'local'

  const [groups, setGroups] = useState<TestGroup[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [members, setMembers] = useState<TestGroupMember[]>([])
  const [roster, setRoster] = useState<OrgRosterEntry[]>([])
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [assignUserId, setAssignUserId] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const canManage =
    mode === 'local' ||
    activeMembership?.role === 'owner' ||
    activeMembership?.role === 'teacher'

  const selected = useMemo(
    () => groups.find((item) => item.id === selectedId) ?? null,
    [groups, selectedId],
  )

  const selectedStatus = selected
    ? resolveTestGroupStatus(selected)
    : null

  const reload = useCallback(async () => {
    const nextGroups = await listTestGroups({
      mode,
      organizationId: activeOrganizationId,
    })
    setGroups(nextGroups)
    setSelectedId((prev) => {
      if (prev && nextGroups.some((item) => item.id === prev)) return prev
      return nextGroups[0]?.id ?? null
    })
    const nextRoster = await listOrgRoster({
      mode,
      organizationId: activeOrganizationId,
    })
    setRoster(nextRoster)
    if (!assignUserId && nextRoster[0]) {
      setAssignUserId(nextRoster[0].userId)
    }
  }, [mode, activeOrganizationId, assignUserId])

  useEffect(() => {
    void reload()
  }, [reload])

  useEffect(() => {
    if (!selectedId) {
      setMembers([])
      return
    }
    void listTestGroupMembers({ mode, testGroupId: selectedId }).then(setMembers)
  }, [mode, selectedId])

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setMessage(null)
    const result = await createTestGroup({
      mode,
      organizationId: activeOrganizationId,
      name,
      notes,
      createdBy: user?.id ?? 'demo-admin',
    })
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setName('')
    setNotes('')
    setMessage(`Gruppe „${result.group.name}“ angelegt.`)
    setSelectedId(result.group.id)
    await reload()
  }

  async function handleAssign() {
    if (!selectedId || !assignUserId) return
    setBusy(true)
    setError(null)
    setMessage(null)
    const result = await assignMember({
      mode,
      testGroupId: selectedId,
      userId: assignUserId,
      assignedBy: user?.id ?? 'demo-admin',
    })
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setMessage('Mitglied zugewiesen.')
    setMembers(await listTestGroupMembers({ mode, testGroupId: selectedId }))
    await refreshEntitlements()
  }

  async function handleUnassign(userId: string) {
    if (!selectedId) return
    setBusy(true)
    setError(null)
    setMessage(null)
    const result = await unassignMember({
      mode,
      testGroupId: selectedId,
      userId,
    })
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setMessage('Mitglied entfernt (nur Testgruppen-Ultra widerrufen).')
    setMembers(await listTestGroupMembers({ mode, testGroupId: selectedId }))
    await refreshEntitlements()
  }

  async function handleActivate() {
    if (!selectedId) return
    setBusy(true)
    setError(null)
    setMessage(null)
    const result = await activateTestGroup({ mode, testGroupId: selectedId })
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setMessage(
      `Ultra aktiviert für ${result.result.membersGranted} Mitglied(er) bis ${formatDeDate(result.result.ultraEndsAt)} (Europe/Berlin). Nicht über Stripe.`,
    )
    await reload()
    await refreshEntitlements()
  }

  return (
    <div className="page-stack">
      <DemoBanner />

      <PageHeader
        title="Testgruppen"
        subtitle="Kohorten anlegen, Nutzer zuweisen, Ultra für 3 Monate freischalten"
        actions={
          <>
            <PlanBadge />
            <ModeBadge />
          </>
        }
      />

      {!unlocked ? (
        <UpgradeCallout
          requiredPlan="flow"
          title="Testgruppen mit Flow"
          detail="Kohorten und zeitlich begrenztes Ultra für Tester — im Free-Tarif gesperrt."
        />
      ) : (
        <>
        <section className="panel test-groups-intro">
          <h2 className="panel-title">Einfache Kohorten</h2>
          <p className="panel-meta">
            Kein Schul-LMS: Owner oder Lehrkraft legt eine Testgruppe an, weist
            Org-Mitglieder zu und aktiviert Ultra für {TEST_GROUP_ULTRA_MONTHS}{' '}
            Monate ab Aktivierung. Die Freischaltung läuft über die Entitlement-
            Quelle <code>test_group</code> — unabhängig von Stripe. Flow bleibt
            danach als Lifetime-Plan bestehen.
          </p>
          {mode === 'local' ? (
            <p className="panel-meta" role="status">
              Demo-Modus: Daten in localStorage. Nach Aktivierung gilt Ultra für
              diese Preview-Sitzung bis zum Ablaufdatum.
            </p>
          ) : null}
          {!canManage ? (
            <p className="panel-meta">
              Nur Owner oder Lehrkraft können Gruppen verwalten. Du siehst die
              Gruppen deiner Klasse.
            </p>
          ) : null}
        </section>

        {canManage ? (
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
        ) : null}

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

            {canManage ? (
              <>
                <h3 className="test-groups-subtitle">Mitglieder zuweisen</h3>
                <div className="test-groups-assign">
                  <select
                    value={assignUserId}
                    onChange={(e) => setAssignUserId(e.target.value)}
                    aria-label="Org-Mitglied wählen"
                  >
                    {roster.map((person) => (
                      <option key={person.userId} value={person.userId}>
                        {person.displayName} · {person.role}
                        {person.email ? ` · ${person.email}` : ''}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={busy || !assignUserId}
                    onClick={() => void handleAssign()}
                  >
                    Zuweisen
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
              </>
            ) : null}

            <h3 className="test-groups-subtitle">Mitglieder</h3>
            {members.length === 0 ? (
              <p className="panel-meta">Noch keine Mitglieder.</p>
            ) : (
              <ul className="test-groups-members">
                {members.map((member) => (
                  <li key={member.userId}>
                    <span>
                      {member.displayName ?? member.userId}
                      {member.role ? ` · ${member.role}` : ''}
                      {member.email ? ` · ${member.email}` : ''}
                    </span>
                    {canManage ? (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={busy}
                        onClick={() => void handleUnassign(member.userId)}
                      >
                        Entfernen
                      </button>
                    ) : null}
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
