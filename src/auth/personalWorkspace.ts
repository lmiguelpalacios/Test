/** Stable slug for the silent personal workspace created for users without a membership. */
export function personalWorkspaceSlug(userId: string): string {
  return `personal-${userId.trim().toLowerCase()}`
}

export const PERSONAL_WORKSPACE_NAME = 'FiBuFlow'
