import { isCheckoutPlanId } from '../../../src/stripe/prices'
import type { CheckoutSessionRequest } from '../../../src/stripe/types'
import { requireSupabaseUser } from '../../lib/auth'
import { resolveStripeConfig, type StripeEnv } from '../../lib/env'
import {
  json,
  methodNotAllowed,
  readJsonBody,
  withCors,
} from '../../lib/http'
import {
  createCheckoutSession,
  findOrCreateCustomer,
  StripeApiError,
} from '../../lib/stripeApi'
import {
  getStripeCustomerId,
  upsertStripeCustomer,
} from '../../lib/supabaseAdmin'

export const onRequestOptions: PagesFunction<StripeEnv> = async (context) =>
  withCors(context.request, new Response(null, { status: 204 }))

export const onRequestPost: PagesFunction<StripeEnv> = async (context) =>
  withCors(context.request, await handleCheckout(context))

export const onRequest: PagesFunction<StripeEnv> = async (context) => {
  if (context.request.method === 'OPTIONS') {
    return withCors(context.request, new Response(null, { status: 204 }))
  }
  if (context.request.method !== 'POST') {
    return withCors(context.request, methodNotAllowed(['POST', 'OPTIONS']))
  }
  return withCors(context.request, await handleCheckout(context))
}

async function handleCheckout(context: {
  request: Request
  env: StripeEnv
}): Promise<Response> {
  const resolved = resolveStripeConfig(context.env)
  if (!resolved.ok) {
    return json(
      {
        ok: false,
        code: resolved.reason,
        error:
          resolved.reason === 'live_key_rejected'
            ? 'Nur Stripe Test-Keys sind erlaubt.'
            : 'Checkout ist nicht konfiguriert (Demo).',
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

  const body = await readJsonBody<CheckoutSessionRequest>(context.request)
  if (!body || !isCheckoutPlanId(body.planId)) {
    return json(
      { ok: false, code: 'invalid_plan', error: 'Ungültiger Plan (flow|ultra).' },
      { status: 400 },
    )
  }

  const origin = new URL(context.request.url).origin
  const appOrigin = context.env.APP_ORIGIN?.trim() || origin
  const successUrl =
    body.successUrl?.trim() ||
    `${appOrigin}/plaene?checkout=success&plan=${body.planId}`
  const cancelUrl =
    body.cancelUrl?.trim() || `${appOrigin}/plaene?checkout=cancel`

  const admin = {
    supabaseUrl: config.supabaseUrl,
    serviceRoleKey: config.supabaseServiceRoleKey,
  }

  try {
    const existingCustomerId = await getStripeCustomerId(admin, user.id)
    const customer = await findOrCreateCustomer({
      secretKey: config.secretKey,
      email: user.email,
      userId: user.id,
      existingCustomerId,
    })

    await upsertStripeCustomer({
      admin,
      userId: user.id,
      stripeCustomerId: customer.id,
      email: user.email,
    })

    const priceId =
      body.planId === 'flow' ? config.prices.flow : config.prices.ultra
    const session = await createCheckoutSession({
      secretKey: config.secretKey,
      customerId: customer.id,
      priceId,
      mode: body.planId === 'flow' ? 'payment' : 'subscription',
      planId: body.planId,
      userId: user.id,
      successUrl,
      cancelUrl,
    })

    if (!session.url) {
      return json(
        {
          ok: false,
          code: 'no_session_url',
          error: 'Stripe lieferte keine Checkout-URL.',
        },
        { status: 502 },
      )
    }

    return json({ ok: true, url: session.url, sessionId: session.id })
  } catch (error) {
    const message =
      error instanceof StripeApiError
        ? 'Stripe Checkout konnte nicht erstellt werden.'
        : 'Checkout fehlgeschlagen.'
    return json(
      {
        ok: false,
        code: 'stripe_error',
        error: message,
      },
      { status: 502 },
    )
  }
}
