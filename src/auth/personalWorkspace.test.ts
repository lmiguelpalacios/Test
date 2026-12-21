import { describe, expect, it } from 'vitest'
import {
  PERSONAL_WORKSPACE_NAME,
  isOrganizationSlugConflict,
  personalWorkspaceSlug,
  personalWorkspaceSlugWithSuffix,
} from './personalWorkspace'

describe('silent personal workspace', () => {
  it('builds a stable slug from the user id', () => {
    expect(personalWorkspaceSlug('A1B2C3D4-E5F6-7890-ABCD-EF1234567890')).toBe(
      'personal-a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    )
  })

  it('builds a collision-safe slug with a unique suffix', () => {
    expect(
      personalWorkspaceSlugWithSuffix('A1B2C3D4-E5F6-7890-ABCD-EF1234567890', 'retry1'),
    ).toBe('personal-a1b2c3d4-e5f6-7890-abcd-ef1234567890-retry1')
  })

  it('matches only organizations_slug_key, not generic unique conflicts', () => {
    expect(
      isOrganizationSlugConflict({
        code: '23505',
        message: 'duplicate key value violates unique constraint "organizations_slug_key"',
      }),
    ).toBe(true)
    expect(
      isOrganizationSlugConflict({
        code: '23505',
        message: 'duplicate key value violates unique constraint "organization_members_pkey"',
      }),
    ).toBe(false)
    expect(isOrganizationSlugConflict({ code: '409', message: 'Conflict' })).toBe(false)
    expect(isOrganizationSlugConflict({ code: 'PGRST116', message: 'not found' })).toBe(
      false,
    )
  })

  it('uses a non-org display name for the hidden workspace', () => {
    expect(PERSONAL_WORKSPACE_NAME).toBe('FiBuFlow')
    expect(PERSONAL_WORKSPACE_NAME.toLowerCase()).not.toContain('klasse')
    expect(PERSONAL_WORKSPACE_NAME.toLowerCase()).not.toContain('organisation')
  })
})
