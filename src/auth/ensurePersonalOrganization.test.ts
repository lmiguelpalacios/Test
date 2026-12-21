import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ensurePersonalOrganization,
  resetEnsurePersonalOrganizationLocks,
} from './ensurePersonalOrganization'

describe('ensurePersonalOrganization', () => {
  beforeEach(() => {
    resetEnsurePersonalOrganizationLocks()
  })

  it('skips create_organization when the user already has a membership', async () => {
    const rpc = vi.fn()
    const client = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            limit: vi.fn(async () => ({
              data: [{ organization_id: 'org-1' }],
              error: null,
            })),
          })),
        })),
      })),
      rpc,
    }

    await ensurePersonalOrganization(client as never, 'user-1')
    expect(rpc).not.toHaveBeenCalled()
  })

  it('dedupes concurrent calls and treats slug 409 as success', async () => {
    let membersCalls = 0
    const rpc = vi.fn(async () => ({
      data: null,
      error: {
        code: '23505',
        message: 'duplicate key value violates unique constraint "organizations_slug_key"',
      },
    }))
    const client = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            limit: vi.fn(async () => {
              membersCalls += 1
              return { data: [], error: null }
            }),
          })),
        })),
      })),
      rpc,
    }

    await Promise.all([
      ensurePersonalOrganization(client as never, 'user-race'),
      ensurePersonalOrganization(client as never, 'user-race'),
    ])

    expect(rpc).toHaveBeenCalledTimes(1)
    expect(membersCalls).toBe(1)
  })
})
