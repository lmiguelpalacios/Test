import type { EntitlementAction } from '../../src/stripe/entitlementMap'

type AdminOptions = {
  supabaseUrl: string
  serviceRoleKey: string
}

async function rest(
  options: AdminOptions,
  path: string,
  init: RequestInit & { prefer?: string } = {},
): Promise<Response> {
  const headers = new Headers(init.headers)
  headers.set('apikey', options.serviceRoleKey)
  headers.set('Authorization', `Bearer ${options.serviceRoleKey}`)
  headers.set('Content-Type', 'application/json')
  if (init.prefer) headers.set('Prefer', init.prefer)
  return fetch(`${options.supabaseUrl}/rest/v1/${path}`, {
    ...init,
    headers,
  })
}

export async function getStripeCustomerId(
  options: AdminOptions,
  userId: string,
): Promise<string | null> {
  const response = await rest(
    options,
    `stripe_customers?user_id=eq.${encodeURIComponent(userId)}&select=stripe_customer_id`,
  )
  if (!response.ok) return null
  const rows = (await response.json()) as Array<{ stripe_customer_id?: string }>
  return rows[0]?.stripe_customer_id ?? null
}

export async function upsertStripeCustomer(options: {
  admin: AdminOptions
  userId: string
  stripeCustomerId: string
  email: string | null
}): Promise<{ ok: boolean; status: number }> {
  const response = await rest(options.admin, 'stripe_customers', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: JSON.stringify({
      user_id: options.userId,
      stripe_customer_id: options.stripeCustomerId,
      email: options.email,
      updated_at: new Date().toISOString(),
    }),
  })
  return { ok: response.ok, status: response.status }
}

function looksLikeMissingRelation(status: number, body: string): boolean {
  if (status === 404 || status === 406) return true
  const lower = body.toLowerCase()
  return (
    lower.includes('does not exist') ||
    lower.includes('pgrst205') ||
    lower.includes('could not find the table') ||
    (lower.includes('relation') && lower.includes('not find'))
  )
}

export type WebhookClaim = 'new' | 'duplicate' | 'in_flight' | 'unavailable'

export async function claimWebhookEvent(options: {
  admin: AdminOptions
  eventId: string
  eventType: string
  summary?: Record<string, unknown>
}): Promise<WebhookClaim> {
  const response = await rest(options.admin, 'stripe_webhook_events', {
    method: 'POST',
    prefer: 'return=minimal',
    body: JSON.stringify({
      event_id: options.eventId,
      event_type: options.eventType,
      status: 'processing',
      payload_summary: options.summary ?? {},
    }),
  })
  if (response.status === 201 || response.status === 200) return 'new'
  const text = await response.text()
  if (looksLikeMissingRelation(response.status, text)) return 'unavailable'

  const duplicate =
    response.status === 409 ||
    text.includes('duplicate') ||
    text.includes('23505')
  if (!duplicate) return 'unavailable'

  const existing = await rest(
    options.admin,
    `stripe_webhook_events?event_id=eq.${encodeURIComponent(options.eventId)}&select=status`,
  )
  if (!existing.ok) return 'unavailable'
  const rows = (await existing.json()) as Array<{ status?: string }>
  const status = rows[0]?.status
  if (status === 'processed') return 'duplicate'
  if (status === 'processing') return 'in_flight'
  if (status === 'failed') {
    const reclaim = await rest(
      options.admin,
      `stripe_webhook_events?event_id=eq.${encodeURIComponent(options.eventId)}&status=eq.failed`,
      {
        method: 'PATCH',
        prefer: 'return=representation',
        body: JSON.stringify({
          status: 'processing',
          processed_at: new Date().toISOString(),
          completed_at: null,
        }),
      },
    )
    if (!reclaim.ok) return 'unavailable'
    const claimed = (await reclaim.json()) as unknown[]
    if (Array.isArray(claimed) && claimed.length > 0) return 'new'
    return 'in_flight'
  }
  return 'unavailable'
}

export async function markWebhookEvent(options: {
  admin: AdminOptions
  eventId: string
  status: 'processed' | 'failed'
}): Promise<void> {
  await rest(
    options.admin,
    `stripe_webhook_events?event_id=eq.${encodeURIComponent(options.eventId)}`,
    {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: JSON.stringify({
        status: options.status,
        completed_at:
          options.status === 'processed' ? new Date().toISOString() : null,
      }),
    },
  )
}

export type RevokedGrantLookup =
  | { ok: true; revoked: boolean }
  | { ok: false; detail: string; schemaMissing?: boolean }

export async function lookupRevokedStripeGrant(
  admin: AdminOptions,
  userId: string,
  sourceRef: string,
  planId: 'flow' | 'ultra',
): Promise<RevokedGrantLookup> {
  const response = await rest(
    admin,
    `user_entitlements?user_id=eq.${encodeURIComponent(userId)}&source=eq.stripe&source_ref=eq.${encodeURIComponent(sourceRef)}&plan_id=eq.${planId}&revoked_at=not.is.null&select=id&limit=1`,
  )
  if (!response.ok) {
    const body = await response.text()
    if (looksLikeMissingRelation(response.status, body)) {
      return {
        ok: false,
        detail: 'schema_missing_user_entitlements',
        schemaMissing: true,
      }
    }
    return { ok: false, detail: `revoked_lookup_failed_${response.status}` }
  }
  const rows = (await response.json()) as unknown[]
  return { ok: true, revoked: rows.length > 0 }
}

export async function findUserIdForCustomer(
  options: AdminOptions,
  stripeCustomerId: string,
): Promise<string | null> {
  const response = await rest(
    options,
    `stripe_customers?stripe_customer_id=eq.${encodeURIComponent(stripeCustomerId)}&select=user_id`,
  )
  if (!response.ok) return null
  const rows = (await response.json()) as Array<{ user_id?: string }>
  return rows[0]?.user_id ?? null
}

export async function applyEntitlementAction(options: {
  admin: AdminOptions
  userId: string
  action: EntitlementAction
}): Promise<{ applied: boolean; detail: string; schemaMissing?: boolean }> {
  const { action, userId, admin } = options
  if (action.type === 'ignore') {
    return { applied: false, detail: action.reason }
  }

  if (action.type === 'grant') {
    const existing = await rest(
      admin,
      `user_entitlements?user_id=eq.${encodeURIComponent(userId)}&source=eq.stripe&source_ref=eq.${encodeURIComponent(action.sourceRef)}&revoked_at=is.null&select=id`,
    )
    if (existing.ok) {
      const rows = (await existing.json()) as unknown[]
      if (rows.length > 0) {
        return { applied: false, detail: 'already_granted' }
      }
    } else {
      const body = await existing.text()
      if (looksLikeMissingRelation(existing.status, body)) {
        return {
          applied: false,
          detail: 'schema_missing_user_entitlements',
          schemaMissing: true,
        }
      }
      return { applied: false, detail: `grant_lookup_failed_${existing.status}` }
    }

    if (action.planId === 'ultra' && action.sourceRef.startsWith('sub_')) {
      const revokedCheck = await lookupRevokedStripeGrant(
        admin,
        userId,
        action.sourceRef,
        'ultra',
      )
      if (!revokedCheck.ok) {
        return {
          applied: false,
          detail: revokedCheck.detail,
          schemaMissing: revokedCheck.schemaMissing,
        }
      }
      if (revokedCheck.revoked) {
        return { applied: false, detail: 'grant_blocked_prior_revoke' }
      }
    }

    const insert = await rest(admin, 'user_entitlements', {
      method: 'POST',
      prefer: 'return=minimal',
      body: JSON.stringify({
        user_id: userId,
        plan_id: action.planId,
        source: 'stripe',
        source_ref: action.sourceRef,
        ends_at: action.endsAt,
        metadata: action.metadata,
        updated_at: new Date().toISOString(),
      }),
    })
    if (!insert.ok) {
      const body = await insert.text()
      if (looksLikeMissingRelation(insert.status, body)) {
        return {
          applied: false,
          detail: 'schema_missing_user_entitlements',
          schemaMissing: true,
        }
      }
      if (
        insert.status === 409 ||
        body.includes('duplicate') ||
        body.includes('23505')
      ) {
        return { applied: false, detail: 'already_granted' }
      }
      return { applied: false, detail: `grant_failed_${insert.status}` }
    }
    return { applied: true, detail: `granted_${action.planId}` }
  }

  if (action.type === 'renew') {
    const patch = await rest(
      admin,
      `user_entitlements?user_id=eq.${encodeURIComponent(userId)}&source=eq.stripe&source_ref=eq.${encodeURIComponent(action.sourceRef)}&plan_id=eq.ultra&revoked_at=is.null`,
      {
        method: 'PATCH',
        prefer: 'return=minimal',
        body: JSON.stringify({
          ends_at: action.endsAt,
          metadata: action.metadata,
          updated_at: new Date().toISOString(),
        }),
      },
    )
    if (!patch.ok) {
      const body = await patch.text()
      if (looksLikeMissingRelation(patch.status, body)) {
        return {
          applied: false,
          detail: 'schema_missing_user_entitlements',
          schemaMissing: true,
        }
      }
      return { applied: false, detail: `renew_failed_${patch.status}` }
    }
    const check = await rest(
      admin,
      `user_entitlements?user_id=eq.${encodeURIComponent(userId)}&source=eq.stripe&source_ref=eq.${encodeURIComponent(action.sourceRef)}&plan_id=eq.ultra&revoked_at=is.null&select=id`,
    )
    if (check.ok) {
      const rows = (await check.json()) as unknown[]
      if (rows.length > 0) {
        return { applied: true, detail: 'renewed_ultra' }
      }
    }

    if (action.allowReactivate === true) {
      const reactivate = await rest(
        admin,
        `user_entitlements?user_id=eq.${encodeURIComponent(userId)}&source=eq.stripe&source_ref=eq.${encodeURIComponent(action.sourceRef)}&plan_id=eq.ultra&revoked_at=not.is.null&select=id&limit=1`,
      )
      if (!reactivate.ok) {
        const body = await reactivate.text()
        if (looksLikeMissingRelation(reactivate.status, body)) {
          return {
            applied: false,
            detail: 'schema_missing_user_entitlements',
            schemaMissing: true,
          }
        }
        return {
          applied: false,
          detail: `reactivate_lookup_failed_${reactivate.status}`,
        }
      }
      const revokedRows = (await reactivate.json()) as unknown[]
      if (revokedRows.length > 0) {
        const unrevoke = await rest(
          admin,
          `user_entitlements?user_id=eq.${encodeURIComponent(userId)}&source=eq.stripe&source_ref=eq.${encodeURIComponent(action.sourceRef)}&plan_id=eq.ultra&revoked_at=not.is.null`,
          {
            method: 'PATCH',
            prefer: 'return=minimal',
            body: JSON.stringify({
              revoked_at: null,
              ends_at: action.endsAt,
              metadata: action.metadata,
              updated_at: new Date().toISOString(),
            }),
          },
        )
        if (!unrevoke.ok) {
          return { applied: false, detail: `reactivate_failed_${unrevoke.status}` }
        }
        return { applied: true, detail: 'reactivated_ultra' }
      }
    }

    if (action.insertIfMissing !== true) {
      return { applied: false, detail: 'renew_no_active_grant' }
    }

    const revokedCheck = await lookupRevokedStripeGrant(
      admin,
      userId,
      action.sourceRef,
      'ultra',
    )
    if (!revokedCheck.ok) {
      return {
        applied: false,
        detail: revokedCheck.detail,
        schemaMissing: revokedCheck.schemaMissing,
      }
    }
    if (revokedCheck.revoked) {
      return { applied: false, detail: 'grant_blocked_prior_revoke' }
    }

    const insert = await rest(admin, 'user_entitlements', {
      method: 'POST',
      prefer: 'return=minimal',
      body: JSON.stringify({
        user_id: userId,
        plan_id: 'ultra',
        source: 'stripe',
        source_ref: action.sourceRef,
        ends_at: action.endsAt,
        metadata: action.metadata,
        updated_at: new Date().toISOString(),
      }),
    })
    if (!insert.ok) {
      const body = await insert.text()
      if (looksLikeMissingRelation(insert.status, body)) {
        return {
          applied: false,
          detail: 'schema_missing_user_entitlements',
          schemaMissing: true,
        }
      }
      if (
        insert.status === 409 ||
        body.includes('duplicate') ||
        body.includes('23505')
      ) {
        return { applied: false, detail: 'already_granted' }
      }
      return { applied: false, detail: `renew_failed_${insert.status}` }
    }
    return { applied: true, detail: 'granted_ultra_on_renew' }
  }

  const now = new Date().toISOString()
  const filters = [
    `user_id=eq.${encodeURIComponent(userId)}`,
    'source=eq.stripe',
    'revoked_at=is.null',
  ]
  if (action.ultraOnly || action.planId === 'ultra') {
    filters.push('plan_id=eq.ultra')
  } else if (action.planId === 'flow') {
    filters.push('plan_id=eq.flow')
  }
  if (action.sourceRef) {
    filters.push(`source_ref=eq.${encodeURIComponent(action.sourceRef)}`)
  }

  const response = await rest(admin, `user_entitlements?${filters.join('&')}`, {
    method: 'PATCH',
    prefer: 'return=minimal',
    body: JSON.stringify({
      revoked_at: now,
      updated_at: now,
    }),
  })
  if (!response.ok) {
    const body = await response.text()
    if (looksLikeMissingRelation(response.status, body)) {
      return {
        applied: false,
        detail: 'schema_missing_user_entitlements',
        schemaMissing: true,
      }
    }
    return { applied: false, detail: `revoke_failed_${response.status}` }
  }
  return { applied: true, detail: `revoked_${action.reason}` }
}

async function rpc(
  options: AdminOptions,
  fn: string,
  args: Record<string, unknown>,
): Promise<{ ok: boolean; body: Record<string, unknown> | null; status: number }> {
  const response = await rest(options, `rpc/${fn}`, {
    method: 'POST',
    prefer: 'return=representation',
    body: JSON.stringify(args),
  })
  const text = await response.text()
  let body: Record<string, unknown> | null = null
  try {
    const parsed = text ? (JSON.parse(text) as unknown) : null
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      body = parsed as Record<string, unknown>
    }
  } catch {
    body = null
  }
  return { ok: response.ok, body, status: response.status }
}

/**
 * After a first successful Flow purchase or Ultra subscribe, grant the
 * referrer 1 month Ultra (source=referral). Renewals must pass isRenewal=true.
 */
export async function tryCompleteReferralReward(options: {
  admin: AdminOptions
  referredUserId: string
  planId: 'flow' | 'ultra'
  sourceRef: string
  isRenewal?: boolean
}): Promise<{ ok: boolean; detail: string }> {
  const result = await rpc(options.admin, 'try_complete_referral_reward', {
    p_referred_user_id: options.referredUserId,
    p_plan: options.planId,
    p_source_ref: options.sourceRef,
    p_is_renewal: options.isRenewal === true,
  })
  if (!result.ok || !result.body) {
    if (result.status === 404 || result.status === 503) {
      return { ok: false, detail: 'referral_rpc_unavailable' }
    }
    return {
      ok: false,
      detail: `referral_reward_http_${result.status}`,
    }
  }
  const reason =
    typeof result.body.reason === 'string' ? result.body.reason : 'unknown'
  return { ok: result.body.ok === true, detail: reason }
}

/** Refund of the qualifying purchase → revoke referral Ultra + block re-reward. */
export async function revokeReferralRewardForPurchase(options: {
  admin: AdminOptions
  sourceRef: string
}): Promise<{ ok: boolean; detail: string }> {
  const result = await rpc(options.admin, 'revoke_referral_reward_for_purchase', {
    p_source_ref: options.sourceRef,
  })
  if (!result.ok || !result.body) {
    if (result.status === 404 || result.status === 503) {
      return { ok: false, detail: 'referral_rpc_unavailable' }
    }
    return {
      ok: false,
      detail: `referral_revoke_http_${result.status}`,
    }
  }
  const reason =
    typeof result.body.reason === 'string' ? result.body.reason : 'unknown'
  return { ok: result.body.ok === true, detail: reason }
}
