import { findUserIdForCustomer } from './supabaseAdmin'

type AdminOptions = {
  supabaseUrl: string
  serviceRoleKey: string
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

export async function resolveUserIdFromStripeObject(options: {
  admin: AdminOptions
  object: Record<string, unknown>
}): Promise<string | null> {
  const obj = options.object
  const meta =
    obj.metadata && typeof obj.metadata === 'object'
      ? (obj.metadata as Record<string, unknown>)
      : null

  const fromMeta = meta ? asString(meta.supabase_user_id) : null
  if (fromMeta) return fromMeta

  const clientRef = asString(obj.client_reference_id)
  if (clientRef) return clientRef

  const customer = asString(obj.customer)
  if (customer) {
    return findUserIdForCustomer(options.admin, customer)
  }

  return null
}
