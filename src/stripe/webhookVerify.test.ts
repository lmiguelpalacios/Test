import { describe, expect, it } from 'vitest'
import { verifyStripeWebhook } from '../../functions/lib/webhookVerify'

async function sign(
  secret: string,
  payload: string,
  timestamp: number,
): Promise<string> {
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
    new TextEncoder().encode(`${timestamp}.${payload}`),
  )
  const hex = [...new Uint8Array(signature)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
  return `t=${timestamp},v1=${hex}`
}

describe('verifyStripeWebhook', () => {
  it('accepts a valid signature', async () => {
    const secret = 'whsec_test_secret'
    const payload = JSON.stringify({
      id: 'evt_test',
      type: 'checkout.session.completed',
      data: { object: {} },
    })
    const timestamp = Math.floor(Date.now() / 1000)
    const header = await sign(secret, payload, timestamp)
    const result = await verifyStripeWebhook({
      payload,
      signatureHeader: header,
      webhookSecret: secret,
      nowSeconds: timestamp,
    })
    expect(result.ok).toBe(true)
  })

  it('rejects a tampered payload', async () => {
    const secret = 'whsec_test_secret'
    const payload = JSON.stringify({ id: 'evt_test', type: 'x', data: { object: {} } })
    const timestamp = Math.floor(Date.now() / 1000)
    const header = await sign(secret, payload, timestamp)
    const result = await verifyStripeWebhook({
      payload: payload.replace('evt_test', 'evt_other'),
      signatureHeader: header,
      webhookSecret: secret,
      nowSeconds: timestamp,
    })
    expect(result.ok).toBe(false)
  })

  it('rejects missing signature', async () => {
    const result = await verifyStripeWebhook({
      payload: '{}',
      signatureHeader: null,
      webhookSecret: 'whsec_x',
    })
    expect(result.ok).toBe(false)
  })
})
