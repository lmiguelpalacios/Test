import type {
  CheckoutSessionRequest,
  CheckoutSessionResponse,
  PortalSessionResponse,
  StripeCheckoutPlanId,
  StripeConfigResponse,
} from './types'

const CONFIG_PATH = '/api/stripe/config'
const CHECKOUT_PATH = '/api/stripe/checkout'
const PORTAL_PATH = '/api/stripe/portal'

async function readJson<T>(response: Response): Promise<T | null> {
  try {
    return (await response.json()) as T
  } catch {
    return null
  }
}

/** Probe Worker/Pages Function availability. Safe in demo — never throws. */
export async function fetchStripeConfig(
  signal?: AbortSignal,
): Promise<StripeConfigResponse> {
  try {
    const response = await fetch(CONFIG_PATH, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    })
    const body = await readJson<StripeConfigResponse>(response)
    if (!body || typeof body.available !== 'boolean') {
      return {
        available: false,
        testMode: true,
        publishableKey: null,
        plans: null,
        reason: 'unreachable',
      }
    }
    return body
  } catch {
    return {
      available: false,
      testMode: true,
      publishableKey: null,
      plans: null,
      reason: 'unreachable',
    }
  }
}

export async function createCheckoutSession(options: {
  planId: StripeCheckoutPlanId
  accessToken: string
  successUrl?: string
  cancelUrl?: string
}): Promise<CheckoutSessionResponse> {
  const payload: CheckoutSessionRequest = {
    planId: options.planId,
    successUrl: options.successUrl,
    cancelUrl: options.cancelUrl,
  }
  try {
    const response = await fetch(CHECKOUT_PATH, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${options.accessToken}`,
      },
      body: JSON.stringify(payload),
    })
    const body = await readJson<CheckoutSessionResponse>(response)
    if (!body) {
      return { ok: false, error: 'Ungültige Server-Antwort.', code: 'bad_response' }
    }
    return body
  } catch {
    return {
      ok: false,
      error: 'Checkout ist gerade nicht erreichbar.',
      code: 'unreachable',
    }
  }
}

export async function createPortalSession(options: {
  accessToken: string
  returnUrl?: string
}): Promise<PortalSessionResponse> {
  try {
    const response = await fetch(PORTAL_PATH, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${options.accessToken}`,
      },
      body: JSON.stringify({ returnUrl: options.returnUrl }),
    })
    const body = await readJson<PortalSessionResponse>(response)
    if (!body) {
      return { ok: false, error: 'Ungültige Server-Antwort.', code: 'bad_response' }
    }
    return body
  } catch {
    return {
      ok: false,
      error: 'Kundenportal ist gerade nicht erreichbar.',
      code: 'unreachable',
    }
  }
}
