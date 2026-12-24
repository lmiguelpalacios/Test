import {
  handleUltraGrantMail,
  type UltraGrantMailEnv,
} from '../lib/handleUltraGrantMail'
import { methodNotAllowed, withCors } from '../lib/http'

export const onRequestOptions: PagesFunction<UltraGrantMailEnv> = async (
  context,
) => withCors(context.request, new Response(null, { status: 204 }))

export const onRequestPost: PagesFunction<UltraGrantMailEnv> = async (context) =>
  withCors(context.request, await handleUltraGrantMail(context))

export const onRequest: PagesFunction<UltraGrantMailEnv> = async (context) => {
  if (context.request.method === 'OPTIONS') {
    return withCors(context.request, new Response(null, { status: 204 }))
  }
  if (context.request.method !== 'POST') {
    return withCors(context.request, methodNotAllowed(['POST', 'OPTIONS']))
  }
  return withCors(context.request, await handleUltraGrantMail(context))
}
