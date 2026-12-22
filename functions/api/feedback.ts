import { handleFeedback, type FeedbackEnv } from '../lib/handleFeedback'
import { methodNotAllowed, withCors } from '../lib/http'

export const onRequestOptions: PagesFunction<FeedbackEnv> = async (context) =>
  withCors(context.request, new Response(null, { status: 204 }))

export const onRequestPost: PagesFunction<FeedbackEnv> = async (context) =>
  withCors(context.request, await handleFeedback(context))

export const onRequest: PagesFunction<FeedbackEnv> = async (context) => {
  if (context.request.method === 'OPTIONS') {
    return withCors(context.request, new Response(null, { status: 204 }))
  }
  if (context.request.method !== 'POST') {
    return withCors(context.request, methodNotAllowed(['POST', 'OPTIONS']))
  }
  return withCors(context.request, await handleFeedback(context))
}
