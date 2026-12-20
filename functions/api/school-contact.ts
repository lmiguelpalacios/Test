import {
  handleSchoolContact,
  type SchoolContactEnv,
} from '../lib/handleSchoolContact'
import { methodNotAllowed, withCors } from '../lib/http'

export const onRequestOptions: PagesFunction<SchoolContactEnv> = async (
  context,
) => withCors(context.request, new Response(null, { status: 204 }))

export const onRequestPost: PagesFunction<SchoolContactEnv> = async (context) =>
  withCors(context.request, await handleSchoolContact(context))

export const onRequest: PagesFunction<SchoolContactEnv> = async (context) => {
  if (context.request.method === 'OPTIONS') {
    return withCors(context.request, new Response(null, { status: 204 }))
  }
  if (context.request.method !== 'POST') {
    return withCors(context.request, methodNotAllowed(['POST', 'OPTIONS']))
  }
  return withCors(context.request, await handleSchoolContact(context))
}
