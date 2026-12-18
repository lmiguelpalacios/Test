/** Stripe-Signature verification with Web Crypto (Workers / Pages Functions). */

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let out = 0
  for (let i = 0; i < a.length; i += 1) {
    out |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return out === 0
}

function parseSignatureHeader(header: string): {
  timestamp: string
  signatures: string[]
} | null {
  const parts = header.split(',').map((part) => part.trim())
  let timestamp = ''
  const signatures: string[] = []
  for (const part of parts) {
    const [key, value] = part.split('=')
    if (key === 't' && value) timestamp = value
    if (key === 'v1' && value) signatures.push(value)
  }
  if (!timestamp || signatures.length === 0) return null
  return { timestamp, signatures }
}

async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(payload),
  )
  return [...new Uint8Array(signature)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

export type VerifyResult =
  | { ok: true; event: Record<string, unknown> }
  | { ok: false; error: string }

const DEFAULT_TOLERANCE_SECONDS = 300

export async function verifyStripeWebhook(options: {
  payload: string
  signatureHeader: string | null
  webhookSecret: string
  toleranceSeconds?: number
  nowSeconds?: number
}): Promise<VerifyResult> {
  if (!options.signatureHeader) {
    return { ok: false, error: 'missing_signature' }
  }
  const parsed = parseSignatureHeader(options.signatureHeader)
  if (!parsed) return { ok: false, error: 'invalid_signature_header' }

  const now = options.nowSeconds ?? Math.floor(Date.now() / 1000)
  const timestamp = Number(parsed.timestamp)
  if (!Number.isFinite(timestamp)) {
    return { ok: false, error: 'invalid_timestamp' }
  }
  const tolerance = options.toleranceSeconds ?? DEFAULT_TOLERANCE_SECONDS
  if (Math.abs(now - timestamp) > tolerance) {
    return { ok: false, error: 'timestamp_out_of_tolerance' }
  }

  const signedPayload = `${parsed.timestamp}.${options.payload}`
  const expected = await hmacSha256Hex(options.webhookSecret, signedPayload)
  const match = parsed.signatures.some((sig) => timingSafeEqual(sig, expected))
  if (!match) return { ok: false, error: 'signature_mismatch' }

  try {
    const event = JSON.parse(options.payload) as Record<string, unknown>
    if (typeof event.id !== 'string' || typeof event.type !== 'string') {
      return { ok: false, error: 'invalid_event_json' }
    }
    return { ok: true, event }
  } catch {
    return { ok: false, error: 'invalid_event_json' }
  }
}
