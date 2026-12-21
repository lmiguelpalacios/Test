import type { DataBackendMode } from '../supabase/env'
import { getSupabaseClient } from '../supabase/client'

/**
 * Testgruppen are platform_admin-only online.
 * Local demo stays available for Preview QA. Online RPC errors fail closed.
 */
export async function canManageAdminTestGroups(options: {
  mode: DataBackendMode
}): Promise<boolean> {
  if (options.mode === 'local') return true
  const client = getSupabaseClient()
  if (!client) return false
  const { data, error } = await client.rpc('is_platform_admin')
  if (error) return false
  return data === true
}
