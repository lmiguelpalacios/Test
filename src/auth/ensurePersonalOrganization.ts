import type { SupabaseClient } from '@supabase/supabase-js'
import {
  PERSONAL_WORKSPACE_NAME,
  isOrganizationSlugConflict,
  personalWorkspaceSlug,
  personalWorkspaceSlugWithSuffix,
} from './personalWorkspace'

/** One in-flight ensure per user — prevents concurrent create_organization 409s. */
const inflightByUser = new Map<string, Promise<void>>()

function randomSlugSuffix(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID().replace(/-/g, '').slice(0, 8)
    }
  } catch {
    /* fall through */
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

async function fetchMembershipCount(
  client: SupabaseClient,
  userId: string,
): Promise<number> {
  const { data, error } = await client
    .from('organization_members')
    .select('organization_id')
    .eq('user_id', userId)
    .limit(1)
  if (error) throw error
  return data?.length ?? 0
}

/**
 * Ensures the signed-in user has a personal organization membership.
 * Skips create when memberships already exist. On organizations_slug_key
 * conflict, re-checks memberships before treating as success; otherwise
 * retries once with a unique slug suffix and surfaces other errors.
 * Membership lookup failures propagate — they are never treated as "no rows".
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
    if ((await fetchMembershipCount(client, userId)) > 0) {
      return
    }

    const baseSlug = personalWorkspaceSlug(userId)
    const first = await client.rpc('create_organization', {
      p_name: PERSONAL_WORKSPACE_NAME,
      p_slug: baseSlug,
    })

    if (!first.error) {
      return
    }

    if (isOrganizationSlugConflict(first.error)) {
      // Concurrent create may have succeeded for this user — verify membership.
      if ((await fetchMembershipCount(client, userId)) > 0) {
        return
      }
      // Slug taken but this user has no membership — try a unique alternative.
      const retrySlug = personalWorkspaceSlugWithSuffix(userId, randomSlugSuffix())
      const second = await client.rpc('create_organization', {
        p_name: PERSONAL_WORKSPACE_NAME,
        p_slug: retrySlug,
      })
      if (second.error) {
        throw second.error
      }
      return
    }

    // Unrelated errors (including other unique violations) must not be swallowed.
    throw first.error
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
