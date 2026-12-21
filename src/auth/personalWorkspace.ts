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

/** Unique-violation / conflict from create_organization (organizations_slug_key). */
export function isOrganizationSlugConflict(error: {
  code?: string | null
  message?: string | null
  details?: string | null
  hint?: string | null
} | null | undefined): boolean {
  if (!error) return false
  const code = String(error.code ?? '').toLowerCase()
  if (code === '23505' || code === '409') return true
  const blob = `${error.message ?? ''} ${error.details ?? ''} ${error.hint ?? ''}`.toLowerCase()
  return (
    blob.includes('organizations_slug_key') ||
    blob.includes('duplicate key') ||
    blob.includes('unique constraint') ||
    blob.includes('already exists')
  )
}
