/** Stable slug for the silent personal workspace created for users without a membership. */
export function personalWorkspaceSlug(userId: string): string {
  return `personal-${userId.trim().toLowerCase()}`
}

/** Collision-safe slug when the base personal slug already exists from a race. */
export function personalWorkspaceSlugWithSuffix(
  userId: string,
  suffix: string | number,
): string {
  const base = personalWorkspaceSlug(userId)
  const clean = String(suffix)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 24)
  return clean ? `${base}-${clean}` : `${base}-${Date.now().toString(36)}`
}

export const PERSONAL_WORKSPACE_NAME = 'FiBuFlow'

/**
 * True only for the organizations.slug unique constraint (`organizations_slug_key`).
 * Generic `23505` / HTTP `409` alone are NOT enough — those can be other conflicts.
 */
export function isOrganizationSlugConflict(error: {
  code?: string | null
  message?: string | null
  details?: string | null
  hint?: string | null
} | null | undefined): boolean {
  if (!error) return false
  const blob = `${error.message ?? ''} ${error.details ?? ''} ${error.hint ?? ''}`.toLowerCase()
  return blob.includes('organizations_slug_key')
}
