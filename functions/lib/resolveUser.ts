import { findUserIdForCustomer } from './supabaseAdmin'

type AdminOptions = {
  supabaseUrl: string
  serviceRoleKey: string
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

/** Auth user ids are UUIDs. Reject anything else so garbage metadata cannot grant. */
export function parseSupabaseUserId(value: unknown): string | null {
  const raw = asString(value)?.trim() ?? ''
  if (!UUID_RE.test(raw)) return null
  return raw.toLowerCase()
}

export type ResolveUserResult =
  | { ok: true; userId: string }
  | { ok: false; reason: 'user_unresolved' | 'user_mismatch' | 'invalid_user_id' }

/**
 * Map a Stripe object to a Supabase user.
 * Valid UUID sources: metadata.supabase_user_id, client_reference_id, stripe_customers.
 * Conflicting valid ids → mismatch (no grant). Invalid metadata is ignored, not trusted.
 */
export async function resolveStripeUser(options: {
  admin: AdminOptions
  object: Record<string, unknown>
}): Promise<ResolveUserResult> {
  const obj = options.object
  const meta =
    obj.metadata && typeof obj.metadata === 'object'
      ? (obj.metadata as Record<string, unknown>)
      : null

  const metaRaw = meta ? asString(meta.supabase_user_id) : null
  const clientRaw = asString(obj.client_reference_id)
  const fromMeta = parseSupabaseUserId(metaRaw)
  const fromClient = parseSupabaseUserId(clientRaw)

  if (metaRaw && !fromMeta && !fromClient) {
    const customer = asString(obj.customer)
    if (customer) {
      const mapped = await findUserIdForCustomer(options.admin, customer)
      const parsed = parseSupabaseUserId(mapped)
      if (parsed) return { ok: true, userId: parsed }
    }
    return { ok: false, reason: 'invalid_user_id' }
  }

  if (fromMeta && fromClient && fromMeta !== fromClient) {
    return { ok: false, reason: 'user_mismatch' }
  }

  const claimed = fromMeta ?? fromClient
  const customer = asString(obj.customer)
  let fromCustomer: string | null = null
  if (customer) {
    fromCustomer = parseSupabaseUserId(
      await findUserIdForCustomer(options.admin, customer),
    )
  }

  if (claimed && fromCustomer && claimed !== fromCustomer) {
    return { ok: false, reason: 'user_mismatch' }
  }

  const userId = claimed ?? fromCustomer
  if (!userId) return { ok: false, reason: 'user_unresolved' }
  return { ok: true, userId }
}

export async function resolveUserIdFromStripeObject(options: {
  admin: AdminOptions
  object: Record<string, unknown>
}): Promise<string | null> {
  const result = await resolveStripeUser(options)
  return result.ok ? result.userId : null
}
