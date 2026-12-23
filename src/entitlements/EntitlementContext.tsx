import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useAuth } from '../auth/AuthContext'
import { useOrg } from '../auth/OrgContext'
import {
  DEFAULT_PLAN_ID,
  planHasFeature,
  type FeatureId,
  type PlanId,
} from '../plans'
import { getSupabaseClient } from '../supabase/client'
import {
  canOpenCatalogTask as canOpenCatalogTaskPure,
  claimCatalogTaskLocal,
} from './freeCatalog'
import {
  readDebugPlanOverride,
  readLocalFreeOpens,
  writeLocalFreeOpens,
} from './localStore'
import { demoGrantsForSession } from './sessionGrants'
import { hasFullCatalogAccess, parsePlanId, resolveEffectivePlan } from './resolve'
import type {
  ClaimResult,
  EntitlementGrant,
  EntitlementSource,
  EntitlementState,
  FreeCatalogOpens,
} from './types'

const EntitlementContext = createContext<EntitlementState | null>(null)

function isEntitlementSource(value: unknown): value is EntitlementSource {
  return (
    value === 'stripe' ||
    value === 'referral' ||
    value === 'test_group' ||
    value === 'admin_grant' ||
    value === 'manual'
  )
}

function mapGrantRow(row: Record<string, unknown>): EntitlementGrant | null {
  const planId = parsePlanId(row.plan_id)
  if (planId !== 'flow' && planId !== 'ultra') return null
  if (!isEntitlementSource(row.source)) return null
  if (typeof row.id !== 'string') return null
  if (typeof row.user_id !== 'string') return null
    if (typeof row.starts_at !== 'string') return null
  return {
    id: row.id,
    planId,
    source: row.source,
    sourceRef: typeof row.source_ref === 'string' ? row.source_ref : null,
    organizationId:
      typeof row.organization_id === 'string' ? row.organization_id : null,
    startsAt: row.starts_at,
    endsAt: typeof row.ends_at === 'string' ? row.ends_at : null,
    revokedAt: typeof row.revoked_at === 'string' ? row.revoked_at : null,
    userId: typeof row.user_id === 'string' ? row.user_id : null,
  }
}

function mapOpensRows(
  rows: Array<{ category_id?: unknown; task_id?: unknown }>,
): FreeCatalogOpens {
  const out: FreeCatalogOpens = {}
  for (const row of rows) {
    if (typeof row.category_id === 'string' && typeof row.task_id === 'string') {
      out[row.category_id] = row.task_id
    }
  }
  return out
}

function parseClaimPayload(data: unknown, fallbackPlan: PlanId): ClaimResult {
  if (!data || typeof data !== 'object') {
    return {
      allowed: false,
      planId: fallbackPlan,
      reason: 'rpc_unavailable',
      openedTaskId: null,
    }
  }
  const payload = data as Record<string, unknown>
  const planId = parsePlanId(payload.plan_id) ?? fallbackPlan
  const reasonRaw = payload.reason
  const reason =
    typeof reasonRaw === 'string' ? (reasonRaw as ClaimResult['reason']) : 'rpc_unavailable'
  return {
    allowed: payload.allowed === true,
    planId,
    reason,
    openedTaskId:
      typeof payload.opened_task_id === 'string' ? payload.opened_task_id : null,
  }
}

export function EntitlementProvider({ children }: { children: ReactNode }) {
  const { mode, user } = useAuth()
  const { activeOrganizationId } = useOrg()
  const [loading, setLoading] = useState(true)
  const [grants, setGrants] = useState<EntitlementGrant[]>([])
  const [freeOpens, setFreeOpens] = useState<FreeCatalogOpens>({})
  const [remotePlan, setRemotePlan] = useState<PlanId | null>(null)

  const refresh = useCallback(async () => {
    if (mode === 'local') {
      // Demo/Preview only: optional local test_group / Flow grants.
      setGrants(demoGrantsForSession('local'))
      setRemotePlan(null)
      setFreeOpens(readLocalFreeOpens())
      setLoading(false)
      return
    }

    if (!user) {
      // Online signed-out: never inherit localStorage demo Ultra grants.
      setGrants([])
      setRemotePlan(null)
      setFreeOpens(readLocalFreeOpens())
      setLoading(false)
      return
    }

    const client = getSupabaseClient()
    if (!client) {
      setGrants([])
      setRemotePlan(null)
      setFreeOpens(readLocalFreeOpens())
      setLoading(false)
      return
    }

    setLoading(true)

    const [grantsRes, planRes, opensRes] = await Promise.all([
      client.from('user_entitlements').select('*').eq('user_id', user.id),
      client.rpc('get_effective_plan', {
        p_organization_id: activeOrganizationId,
      }),
      activeOrganizationId
        ? client
            .from('free_catalog_opens')
            .select('category_id, task_id')
            .eq('organization_id', activeOrganizationId)
            .eq('user_id', user.id)
        : Promise.resolve({ data: [], error: null }),
    ])

    const nextGrants: EntitlementGrant[] = []
    if (!grantsRes.error && Array.isArray(grantsRes.data)) {
      for (const row of grantsRes.data) {
        const mapped = mapGrantRow(row as Record<string, unknown>)
        if (mapped) nextGrants.push(mapped)
      }
    }
    setGrants(nextGrants)

    if (!planRes.error) {
      const parsed = parsePlanId(planRes.data)
      setRemotePlan(parsed)
    } else {
      // Migration not applied yet — derive from grants client-side.
      setRemotePlan(null)
    }

    if (!opensRes.error && Array.isArray(opensRes.data)) {
      setFreeOpens(mapOpensRows(opensRes.data))
    } else {
      // Fall back to local Free opens so Preview still gates without RPC.
      setFreeOpens(readLocalFreeOpens())
    }

    setLoading(false)
  }, [mode, user, activeOrganizationId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const planId = useMemo<PlanId>(() => {
    const debug = mode === 'local' ? readDebugPlanOverride() : null
    if (debug) return debug
    if (remotePlan) return remotePlan
    if (grants.length > 0) {
      return resolveEffectivePlan(grants, activeOrganizationId)
    }
    if (mode === 'local') {
      const demoGrants = demoGrantsForSession('local')
      if (demoGrants.length > 0) {
        return resolveEffectivePlan(demoGrants, activeOrganizationId)
      }
    }
    return DEFAULT_PLAN_ID
  }, [mode, remotePlan, grants, activeOrganizationId])

  const canAccess = useCallback(
    (featureId: FeatureId) => planHasFeature(planId, featureId),
    [planId],
  )

  const canOpenCatalogTask = useCallback(
    (categoryId: string, taskId: string) =>
      canOpenCatalogTaskPure(planId, freeOpens, categoryId, taskId),
    [planId, freeOpens],
  )

  const claimCatalogTask = useCallback(
    async (categoryId: string, taskId: string): Promise<ClaimResult> => {
      if (mode === 'local' || !user) {
        const { result, nextOpens } = claimCatalogTaskLocal(
          planId,
          freeOpens,
          categoryId,
          taskId,
        )
        if (result.allowed && result.reason === 'claimed') {
          setFreeOpens(nextOpens)
          writeLocalFreeOpens(nextOpens)
        }
        return {
          ...result,
          reason: result.reason === 'claimed' ? 'demo' : result.reason,
        }
      }

      const client = getSupabaseClient()
      if (!client || !activeOrganizationId) {
        // Online but no org / client: degrade to local Free gate.
        const { result, nextOpens } = claimCatalogTaskLocal(
          planId,
          freeOpens,
          categoryId,
          taskId,
        )
        if (result.allowed && result.reason === 'claimed') {
          setFreeOpens(nextOpens)
          writeLocalFreeOpens(nextOpens)
        }
        return {
          ...result,
          reason:
            result.reason === 'claimed' ? 'rpc_unavailable' : result.reason,
        }
      }

      const { data, error } = await client.rpc('claim_free_catalog_task', {
        p_organization_id: activeOrganizationId,
        p_category_id: categoryId,
        p_task_id: taskId,
      })

      if (error) {
        const { result, nextOpens } = claimCatalogTaskLocal(
          planId,
          freeOpens,
          categoryId,
          taskId,
        )
        if (result.allowed && result.reason === 'claimed') {
          setFreeOpens(nextOpens)
          writeLocalFreeOpens(nextOpens)
        }
        return {
          ...result,
          reason:
            result.reason === 'claimed' ? 'rpc_unavailable' : result.reason,
        }
      }

      const parsed = parseClaimPayload(data, planId)
      if (parsed.allowed && parsed.openedTaskId && parsed.planId === 'free') {
        setFreeOpens((prev) => ({
          ...prev,
          [categoryId]: parsed.openedTaskId as string,
        }))
      }
      return parsed
    },
    [mode, user, planId, freeOpens, activeOrganizationId],
  )

  const value = useMemo<EntitlementState>(
    () => ({
      loading,
      planId,
      grants,
      freeOpens,
      hasFullCatalog: hasFullCatalogAccess(planId),
      canAccess,
      canOpenCatalogTask,
      claimCatalogTask,
      refresh,
    }),
    [
      loading,
      planId,
      grants,
      freeOpens,
      canAccess,
      canOpenCatalogTask,
      claimCatalogTask,
      refresh,
    ],
  )

  return (
    <EntitlementContext.Provider value={value}>
      {children}
    </EntitlementContext.Provider>
  )
}

export function useEntitlement(): EntitlementState {
  const ctx = useContext(EntitlementContext)
  if (!ctx) {
    throw new Error('useEntitlement must be used within EntitlementProvider')
  }
  return ctx
}
