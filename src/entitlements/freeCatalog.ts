import type { PlanId } from '../plans'
import { hasFullCatalogAccess } from './resolve'
import type { ClaimReason, ClaimResult, FreeCatalogOpens } from './types'

export function canOpenCatalogTask(
  planId: PlanId,
  freeOpens: FreeCatalogOpens,
  categoryId: string,
  taskId: string,
): boolean {
  if (hasFullCatalogAccess(planId)) return true
  const opened = freeOpens[categoryId]
  return opened == null || opened === taskId
}

export function openedTaskForCategory(
  freeOpens: FreeCatalogOpens,
  categoryId: string,
): string | null {
  return freeOpens[categoryId] ?? null
}

/** Pure claim for demo / offline Free enforcement. */
export function claimCatalogTaskLocal(
  planId: PlanId,
  freeOpens: FreeCatalogOpens,
  categoryId: string,
  taskId: string,
): { result: ClaimResult; nextOpens: FreeCatalogOpens } {
  if (!categoryId.trim() || !taskId.trim()) {
    return {
      result: {
        allowed: false,
        planId,
        reason: 'invalid_args',
        openedTaskId: freeOpens[categoryId] ?? null,
      },
      nextOpens: freeOpens,
    }
  }

  if (hasFullCatalogAccess(planId)) {
    return {
      result: {
        allowed: true,
        planId,
        reason: 'full_catalog',
        openedTaskId: null,
      },
      nextOpens: freeOpens,
    }
  }

  const existing = freeOpens[categoryId]
  if (existing != null) {
    if (existing === taskId) {
      return {
        result: {
          allowed: true,
          planId: 'free',
          reason: 'already_claimed',
          openedTaskId: existing,
        },
        nextOpens: freeOpens,
      }
    }
    return {
      result: {
        allowed: false,
        planId: 'free',
        reason: 'category_limit',
        openedTaskId: existing,
      },
      nextOpens: freeOpens,
    }
  }

  const nextOpens = { ...freeOpens, [categoryId]: taskId }
  return {
    result: {
      allowed: true,
      planId: 'free',
      reason: 'claimed',
      openedTaskId: taskId,
    },
    nextOpens,
  }
}

export function claimReasonLabel(reason: ClaimReason): string {
  switch (reason) {
    case 'category_limit':
      return 'Im Free-Tarif ist nur eine Aufgabe pro Themenkategorie freigeschaltet.'
    case 'full_catalog':
      return 'Voller Katalog freigeschaltet.'
    case 'already_claimed':
    case 'claimed':
      return 'Aufgabe freigeschaltet.'
    case 'not_authenticated':
      return 'Anmeldung erforderlich.'
    case 'not_org_member':
      return 'Keine Klassenmitgliedschaft.'
    case 'invalid_args':
      return 'Ungültige Angabe.'
    case 'rpc_unavailable':
      return 'Entitlement-RPC noch nicht auf dem Server — lokal begrenzt.'
    case 'demo':
      return 'Demo: Free-Limit lokal gespeichert.'
  }
}
