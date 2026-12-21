import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ensurePersonalOrganization,
  resetEnsurePersonalOrganizationLocks,
} from './ensurePersonalOrganization'
import { isOrganizationSlugConflict } from './personalWorkspace'

const SLUG_CONFLICT = {
  code: '23505',
  message: 'duplicate key value violates unique constraint "organizations_slug_key"',
}

type MembershipResult =
  | { data: { organization_id: string }[] | null; error: null }
  | { data: null; error: { message: string; code?: string } }

function membershipClient(options: {
  membershipSequences: MembershipResult[]
  rpcResults: Array<{ data: unknown; error: unknown }>
}) {
  let membersCalls = 0
  const rpc = vi.fn(async () => {
    const next = options.rpcResults.shift()
    if (!next) throw new Error('unexpected rpc call')
    return next
  })
  const client = {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          limit: vi.fn(async () => {
            const next = options.membershipSequences[membersCalls] ?? {
              data: [],
              error: null,
            }
            membersCalls += 1
            return next
          }),
        })),
      })),
    })),
    rpc,
  }
  return { client, rpc, getMembersCalls: () => membersCalls }
}

describe('isOrganizationSlugConflict', () => {
  it('matches only organizations_slug_key, not generic 23505/409', () => {
    expect(isOrganizationSlugConflict(SLUG_CONFLICT)).toBe(true)
    expect(
      isOrganizationSlugConflict({
        code: '23505',
        message: 'duplicate key value violates unique constraint "organization_members_pkey"',
      }),
    ).toBe(false)
    expect(
      isOrganizationSlugConflict({
        code: '409',
        message: 'Conflict',
      }),
    ).toBe(false)
    expect(
      isOrganizationSlugConflict({
        code: '23505',
        message: 'unique constraint violation',
      }),
    ).toBe(false)
  })
})

describe('ensurePersonalOrganization', () => {
  beforeEach(() => {
    resetEnsurePersonalOrganizationLocks()
  })

  it('skips create_organization when the user already has a membership', async () => {
    const { client, rpc } = membershipClient({
      membershipSequences: [{ data: [{ organization_id: 'org-1' }], error: null }],
      rpcResults: [],
    })
    await ensurePersonalOrganization(client as never, 'user-1')
    expect(rpc).not.toHaveBeenCalled()
  })

  it('treats slug conflict as success when membership already exists', async () => {
    const { client, rpc, getMembersCalls } = membershipClient({
      membershipSequences: [
        { data: [], error: null },
        { data: [{ organization_id: 'org-from-race' }], error: null },
      ],
      rpcResults: [{ data: null, error: SLUG_CONFLICT }],
    })

    await ensurePersonalOrganization(client as never, 'user-race-ok')
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(getMembersCalls()).toBe(2)
  })

  it('retries with an alternative slug when slug conflicts and no membership exists', async () => {
    const { client, rpc, getMembersCalls } = membershipClient({
      membershipSequences: [
        { data: [], error: null },
        { data: [], error: null },
      ],
      rpcResults: [
        { data: null, error: SLUG_CONFLICT },
        { data: 'org-retry', error: null },
      ],
    })

    await ensurePersonalOrganization(client as never, 'user-retry')
    expect(rpc).toHaveBeenCalledTimes(2)
    const secondCall = rpc.mock.calls[1] as unknown as [string, { p_slug: string }]
    expect(secondCall[0]).toBe('create_organization')
    expect(secondCall[1].p_slug).toMatch(/^personal-user-retry-/)
    expect(secondCall[1].p_slug).not.toBe('personal-user-retry')
    expect(getMembersCalls()).toBe(2)
  })

  it('does not swallow unrelated unique-constraint errors as success', async () => {
    const unrelated = {
      code: '23505',
      message: 'duplicate key value violates unique constraint "organization_members_pkey"',
    }
    const { client, rpc } = membershipClient({
      membershipSequences: [{ data: [], error: null }],
      rpcResults: [{ data: null, error: unrelated }],
    })

    await expect(
      ensurePersonalOrganization(client as never, 'user-unrelated'),
    ).rejects.toMatchObject(unrelated)
    expect(rpc).toHaveBeenCalledTimes(1)
  })

  it('propagates first membership query failures without calling create_organization', async () => {
    const lookupError = { message: 'permission denied for table organization_members', code: '42501' }
    const { client, rpc } = membershipClient({
      membershipSequences: [{ data: null, error: lookupError }],
      rpcResults: [],
    })

    await expect(
      ensurePersonalOrganization(client as never, 'user-lookup-fail'),
    ).rejects.toMatchObject(lookupError)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('propagates re-query failures after slug conflict without a second create', async () => {
    const requeryError = { message: 'network timeout reading organization_members', code: 'PGRST301' }
    const { client, rpc, getMembersCalls } = membershipClient({
      membershipSequences: [
        { data: [], error: null },
        { data: null, error: requeryError },
      ],
      rpcResults: [{ data: null, error: SLUG_CONFLICT }],
    })

    await expect(
      ensurePersonalOrganization(client as never, 'user-requery-fail'),
    ).rejects.toMatchObject(requeryError)
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(getMembersCalls()).toBe(2)
  })

  it('dedupes concurrent calls for the same user', async () => {
    let resolveMembers!: (value: { data: unknown[]; error: null }) => void
    const membersPromise = new Promise<{ data: unknown[]; error: null }>((resolve) => {
      resolveMembers = resolve
    })
    const rpc = vi.fn(async () => ({ data: 'org-1', error: null }))
    let membersCalls = 0
    const client = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            limit: vi.fn(() => {
              membersCalls += 1
              return membersPromise
            }),
          })),
        })),
      })),
      rpc,
    }

    const a = ensurePersonalOrganization(client as never, 'user-concurrent')
    const b = ensurePersonalOrganization(client as never, 'user-concurrent')
    resolveMembers({ data: [], error: null })
    await Promise.all([a, b])

    expect(rpc).toHaveBeenCalledTimes(1)
    expect(membersCalls).toBe(1)
  })
})
