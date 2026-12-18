import { isPlanId, type PlanId } from '../plans'
import type { FreeCatalogOpens } from './types'

const OPENS_KEY = 'fibuflow.freeCatalogOpens'
/** Demo/Preview QA only — never trusted as a paid entitlement. */
export const DEBUG_PLAN_KEY = 'fibuflow.debugPlan'

export function readLocalFreeOpens(): FreeCatalogOpens {
  try {
    const raw = window.localStorage.getItem(OPENS_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: FreeCatalogOpens = {}
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string' && value.length > 0) out[key] = value
    }
    return out
  } catch {
    return {}
  }
}

export function writeLocalFreeOpens(opens: FreeCatalogOpens): void {
  try {
    window.localStorage.setItem(OPENS_KEY, JSON.stringify(opens))
  } catch {
    /* ignore quota / private mode */
  }
}

export function readDebugPlanOverride(): PlanId | null {
  try {
    const raw = window.localStorage.getItem(DEBUG_PLAN_KEY)
    if (!raw || !isPlanId(raw)) return null
    return raw
  } catch {
    return null
  }
}
