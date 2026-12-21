import { describe, expect, it } from 'vitest'
import { PERSONAL_WORKSPACE_NAME, personalWorkspaceSlug } from './personalWorkspace'

describe('silent personal workspace', () => {
  it('builds a stable slug from the user id', () => {
    expect(personalWorkspaceSlug('A1B2C3D4-E5F6-7890-ABCD-EF1234567890')).toBe(
      'personal-a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    )
  })

  it('uses a non-org display name for the hidden workspace', () => {
    expect(PERSONAL_WORKSPACE_NAME).toBe('FiBuFlow')
    expect(PERSONAL_WORKSPACE_NAME.toLowerCase()).not.toContain('klasse')
    expect(PERSONAL_WORKSPACE_NAME.toLowerCase()).not.toContain('organisation')
  })
})
