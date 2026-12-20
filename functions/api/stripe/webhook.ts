import type { StripeEnv } from '../../lib/env'
import { handleStripeWebhook } from '../../lib/handleStripeWebhook'
import { methodNotAllowed, withCors } from '../../lib/http'

export const onRequestOptions: PagesFunction<StripeEnv> = async (context) =>
  withCors(context.request, new Response(null, { status: 204 }))

export const onRequestPost: PagesFunction<StripeEnv> = async (context) =>
  withCors(context.request, await handleStripeWebhook(context))

export const onRequest: PagesFunction<StripeEnv> = async (context) => {
  if (context.request.method === 'OPTIONS') {
    return withCors(context.request, new Response(null, { status: 204 }))
  }
  if (context.request.method !== 'POST') {
    return withCors(context.request, methodNotAllowed(['POST', 'OPTIONS']))
  }
  return withCors(context.request, await handleStripeWebhook(context))
}
