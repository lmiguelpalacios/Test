import { useAuth } from '../auth/AuthContext'
import { useOrg } from '../auth/OrgContext'
import { useDataBackend } from '../persistence/DataBackendContext'

export function ModeBadge({ compact = false }: { compact?: boolean }) {
  const { mode, user } = useAuth()
  const { activeMembership } = useOrg()
  const { awaitingRemoteSession } = useDataBackend()

  if (mode === 'local') {
    return (
      <span className="demo-chip" title="Workspace v5 im Browser (localStorage)">
        {compact ? 'Lokal' : 'Lokaler Demo-Modus'}
      </span>
    )
  }

  if (awaitingRemoteSession || !user) {
    return (
      <span
        className="mode-chip mode-chip-warn"
        title="Online-Modus — Anmeldung nötig (nordlicht-handels)"
      >
        {compact ? 'Online…' : 'Online — Anmeldung erforderlich'}
      </span>
    )
  }

  return (
    <span
      className="mode-chip mode-chip-online"
      title={
        activeMembership
          ? `Online · ${activeMembership.organizationName} (${activeMembership.role}) — nordlicht-handels`
          : 'Online — nordlicht-handels'
      }
    >
      {compact
        ? 'Online'
        : `Online · ${activeMembership?.organizationName ?? 'Organisation'}`}
    </span>
  )
}
