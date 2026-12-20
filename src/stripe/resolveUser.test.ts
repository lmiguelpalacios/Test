import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  parseSupabaseUserId,
  resolveStripeUser,
} from '../../functions/lib/resolveUser'

const admin = {
  supabaseUrl: 'https://example.supabase.co',
  serviceRoleKey: 'service-role-test-key',
}

const USER_A = 'b73def7d-2479-4e49-b45f-73cc26807dc9'
const USER_B = '11111111-1111-4111-8111-111111111111'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('parseSupabaseUserId', () => {
  it('accepts UUIDs and rejects garbage', () => {
    expect(parseSupabaseUserId(USER_A)).toBe(USER_A)
    expect(parseSupabaseUserId('user-1')).toBeNull()
    expect(parseSupabaseUserId('')).toBeNull()
    expect(parseSupabaseUserId(null)).toBeNull()
  })
})

describe('resolveStripeUser — test 13 invalid metadata', () => {
  it('does not resolve invalid supabase_user_id without another valid source', async () => {
    const result = await resolveStripeUser({
      admin,
      object: {
        metadata: { supabase_user_id: 'not-a-uuid', plan_id: 'flow' },
      },
    })
    expect(result).toEqual({ ok: false, reason: 'invalid_user_id' })
  })

  it('refuses conflicting metadata vs client_reference_id', async () => {
    const result = await resolveStripeUser({
      admin,
      object: {
        metadata: { supabase_user_id: USER_A },
        client_reference_id: USER_B,
      },
    })
    expect(result).toEqual({ ok: false, reason: 'user_mismatch' })
  })

  it('refuses metadata that disagrees with stripe_customers mapping', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify([{ user_id: USER_B }]), { status: 200 }),
      ),
    )
    const result = await resolveStripeUser({
      admin,
      object: {
        customer: 'cus_conflict',
        metadata: { supabase_user_id: USER_A },
      },
    })
    expect(result).toEqual({ ok: false, reason: 'user_mismatch' })
  })

  it('resolves valid matching metadata and client_reference_id', async () => {
    const result = await resolveStripeUser({
      admin,
      object: {
        metadata: { supabase_user_id: USER_A },
        client_reference_id: USER_A,
      },
    })
    expect(result).toEqual({ ok: true, userId: USER_A })
  })
})
