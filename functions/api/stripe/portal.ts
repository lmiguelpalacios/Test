import { requireSupabaseUser } from '../../lib/auth'
import { resolveStripeConfig, type StripeEnv } from '../../lib/env'
import {
  json,
  methodNotAllowed,
  readJsonBody,
  withCors,
} from '../../lib/http'
import {
  createBillingPortalSession,
  StripeApiError,
} from '../../lib/stripeApi'
import { getStripeCustomerId } from '../../lib/supabaseAdmin'

export const onRequestOptions: PagesFunction<StripeEnv> = async (context) =>
  withCors(context.request, new Response(null, { status: 204 }))

export const onRequestPost: PagesFunction<StripeEnv> = async (context) =>
  withCors(context.request, await handlePortal(context))

export const onRequest: PagesFunction<StripeEnv> = async (context) => {
  if (context.request.method === 'OPTIONS') {
    return withCors(context.request, new Response(null, { status: 204 }))
  }
  if (context.request.method !== 'POST') {
    return withCors(context.request, methodNotAllowed(['POST', 'OPTIONS']))
  }
  return withCors(context.request, await handlePortal(context))
}

async function handlePortal(context: {
  request: Request
  env: StripeEnv
}): Promise<Response> {
  const resolved = resolveStripeConfig(context.env)
  if (!resolved.ok) {
    return json(
      {
        ok: false,
        code: resolved.reason,
        error: 'Kundenportal ist nicht konfiguriert (Demo).',
      },
      { status: 503 },
    )
  }

  const { config } = resolved
  const user = await requireSupabaseUser({
    request: context.request,
    supabaseUrl: config.supabaseUrl,
    supabaseAnonKey: config.supabaseAnonKey,
  })
  if (user instanceof Response) return user

  const body = await readJsonBody<{ returnUrl?: string }>(context.request)
  const origin = new URL(context.request.url).origin
  const appOrigin = context.env.APP_ORIGIN?.trim() || origin
  const returnUrl = body?.returnUrl?.trim() || `${appOrigin}/plaene`

  const admin = {
    supabaseUrl: config.supabaseUrl,
    serviceRoleKey: config.supabaseServiceRoleKey,
  }
  const customerId = await getStripeCustomerId(admin, user.id)
  if (!customerId) {
    return json(
      {
        ok: false,
        code: 'no_customer',
        error: 'Kein Stripe-Kunde für dieses Konto — zuerst Flow oder Ultra kaufen.',
      },
      { status: 404 },
    )
  }

  try {
    const session = await createBillingPortalSession({
      secretKey: config.secretKey,
      customerId,
      returnUrl,
    })
    return json({ ok: true, url: session.url })
  } catch (error) {
    const message =
      error instanceof StripeApiError
        ? 'Stripe-Kundenportal konnte nicht geöffnet werden.'
        : 'Kundenportal fehlgeschlagen.'
    return json({ ok: false, code: 'stripe_error', error: message }, { status: 502 })
  }
}
