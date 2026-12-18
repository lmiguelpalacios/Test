export type AuthUser = {
  id: string
  email: string | null
}

export async function requireSupabaseUser(options: {
  request: Request
  supabaseUrl: string
  supabaseAnonKey: string
}): Promise<AuthUser | Response> {
  const header = options.request.headers.get('Authorization')
  if (!header?.startsWith('Bearer ')) {
    return jsonError(401, 'missing_bearer', 'Anmeldung erforderlich.')
  }
  const token = header.slice('Bearer '.length).trim()
  if (!token) {
    return jsonError(401, 'missing_bearer', 'Anmeldung erforderlich.')
  }

  const response = await fetch(`${options.supabaseUrl}/auth/v1/user`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: options.supabaseAnonKey,
    },
  })

  if (!response.ok) {
    return jsonError(401, 'invalid_token', 'Sitzung ungültig oder abgelaufen.')
  }

  const body = (await response.json()) as {
    id?: string
    email?: string | null
  }
  if (!body.id) {
    return jsonError(401, 'invalid_token', 'Sitzung ungültig oder abgelaufen.')
  }

  return {
    id: body.id,
    email: typeof body.email === 'string' ? body.email : null,
  }
}

function jsonError(
  status: number,
  code: string,
  error: string,
): Response {
  return new Response(JSON.stringify({ ok: false, code, error }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}
