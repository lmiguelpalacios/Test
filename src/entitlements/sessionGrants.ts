import { readDemoEntitlementGrants } from '../testGroups/localStore'
import type { EntitlementGrant } from './types'

/**
 * Demo/Preview Ultra grants live in localStorage.
 * Only the local demo session may load them — never supabase mode,
 * including signed-out online sessions.
 */
export function demoGrantsForSession(
  mode: 'local' | 'supabase',
): EntitlementGrant[] {
  if (mode !== 'local') return []
  return readDemoEntitlementGrants()
}
