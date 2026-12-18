import { resolveStripeConfig, type StripeEnv } from '../../lib/env'
import { json, methodNotAllowed, withCors } from '../../lib/http'

type Context = { request: Request; env: StripeEnv }

export const onRequestOptions: PagesFunction<StripeEnv> = async (context) =>
  withCors(context.request, new Response(null, { status: 204 }))

export const onRequestGet: PagesFunction<StripeEnv> = async (context) => {
  return withCors(context.request, handleConfig(context))
}

export const onRequest: PagesFunction<StripeEnv> = async (context) => {
  if (context.request.method === 'OPTIONS') {
    return withCors(context.request, new Response(null, { status: 204 }))
  }
  if (context.request.method !== 'GET') {
    return withCors(context.request, methodNotAllowed(['GET', 'OPTIONS']))
  }
  return withCors(context.request, handleConfig(context))
}

function handleConfig(context: Context): Response {
  const resolved = resolveStripeConfig(context.env)
  if (!resolved.ok) {
    return json({
      available: false,
      testMode: true,
      publishableKey: null,
      plans: null,
      reason: resolved.reason,
      missing: resolved.missing,
    })
  }

  return json({
    available: true,
    testMode: true,
    publishableKey: resolved.config.publishableKey,
    plans: {
      flow: { priceId: resolved.config.prices.flow },
      ultra: { priceId: resolved.config.prices.ultra },
    },
  })
}
