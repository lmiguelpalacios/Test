import type { SupabaseClient } from '@supabase/supabase-js'
import {
  PERSONAL_WORKSPACE_NAME,
  isOrganizationSlugConflict,
  personalWorkspaceSlug,
  personalWorkspaceSlugWithSuffix,
} from './personalWorkspace'

/** One in-flight ensure per user — prevents concurrent create_organization 409s. */
const inflightByUser = new Map<string, Promise<void>>()

/**
 * Ensures the signed-in user has a personal organization membership.
 * Skips create when memberships already exist; treats slug 409 as success;
 * retries once with a unique suffix if needed.
 */
export async function ensurePersonalOrganization(
  client: SupabaseClient,
  userId: string,
): Promise<void> {
  const existing = inflightByUser.get(userId)
  if (existing) {
    await existing
    return
  }

  const run = (async () => {
    const { data: members, error: membersError } = await client
      .from('organization_members')
      .select('organization_id')
      .eq('user_id', userId)
      .limit(1)

    if (!membersError && (members?.length ?? 0) > 0) {
      return
    }

    const baseSlug = personalWorkspaceSlug(userId)
    const first = await client.rpc('create_organization', {
      p_name: PERSONAL_WORKSPACE_NAME,
      p_slug: baseSlug,
    })

    if (!first.error || isOrganizationSlugConflict(first.error)) {
      return
    }

    const retrySlug = personalWorkspaceSlugWithSuffix(
      userId,
      `${Date.now().toString(36)}`,
    )
    const second = await client.rpc('create_organization', {
      p_name: PERSONAL_WORKSPACE_NAME,
      p_slug: retrySlug,
    })

    if (second.error && !isOrganizationSlugConflict(second.error)) {
      throw second.error
    }
  })()

  inflightByUser.set(userId, run)
  try {
    await run
  } finally {
    if (inflightByUser.get(userId) === run) {
      inflightByUser.delete(userId)
    }
  }
}

/** Test helper — clears the in-flight lock map. */
export function resetEnsurePersonalOrganizationLocks(): void {
  inflightByUser.clear()
}
