import { useAuth } from '../auth/AuthContext'
import { useOrg } from '../auth/OrgContext'
import { useDataBackend } from '../persistence/DataBackendContext'

export function ModeBadge({ compact = false }: { compact?: boolean }) {
  const { mode, user } = useAuth()
  const { activeMembership } = useOrg()
  const { awaitingRemoteSession } = useDataBackend()

  if (mode === 'local') {
    return (
      <span className="demo-chip" title="Übungsdaten bleiben in diesem Browser">
        Demo
      </span>
    )
  }

  if (awaitingRemoteSession || !user) {
    return (
      <span className="mode-chip mode-chip-warn" title="Bitte anmelden">
        {compact ? 'Online…' : 'Anmeldung erforderlich'}
      </span>
    )
  }

  return (
    <span
      className="mode-chip mode-chip-online"
      title={
        activeMembership
          ? `${activeMembership.organizationName} (${activeMembership.role})`
          : 'Online'
      }
    >
      {compact
        ? 'Online'
        : `Online · ${activeMembership?.organizationName ?? 'Organisation'}`}
    </span>
  )
}
