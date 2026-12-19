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
}): Promise<void> {
  await rest(options.admin, 'stripe_customers', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: JSON.stringify({
      user_id: options.userId,
      stripe_customer_id: options.stripeCustomerId,
      email: options.email,
      updated_at: new Date().toISOString(),
    }),
  })
}

function looksLikeMissingRelation(status: number, body: string): boolean {
  if (status === 404 || status === 406) return true
  const lower = body.toLowerCase()
  return (
    lower.includes('does not exist') ||
    lower.includes('pgrst205') ||
    lower.includes('could not find the table') ||
    lower.includes('relation') && lower.includes('not find')
  )
}

export async function claimWebhookEvent(options: {
  admin: AdminOptions
  eventId: string
  eventType: string
  summary?: Record<string, unknown>
}): Promise<'new' | 'duplicate' | 'unavailable'> {
  const response = await rest(options.admin, 'stripe_webhook_events', {
    method: 'POST',
    prefer: 'return=minimal',
    body: JSON.stringify({
      event_id: options.eventId,
      event_type: options.eventType,
      payload_summary: options.summary ?? {},
    }),
  })
  if (response.status === 201 || response.status === 200) return 'new'
  if (response.status === 409) return 'duplicate'
  // Table missing (migration not applied) or other error — continue without claiming.
  const text = await response.text()
  if (looksLikeMissingRelation(response.status, text) || text.includes('stripe_webhook_events')) {
    return 'unavailable'
  }
  // Unique violation often 409; PostgREST may return 23505 in body with 409.
  if (text.includes('duplicate') || text.includes('23505')) return 'duplicate'
  return 'unavailable'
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
    // Idempotent on source_ref: skip if an active grant with same ref exists.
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
    }
    if (patch.ok) {
      // If no row matched, grant fresh.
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
      return { applied: false, detail: `renew_failed_${insert.status}` }
    }
    return { applied: true, detail: 'granted_ultra_on_renew' }
  }

  // revoke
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
    // Migration not applied yet — soft-skip so Stripe webhooks still ack.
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
