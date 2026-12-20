/** Minimal Stripe REST helper (test mode). No SDK — Workers-friendly. */

export class StripeApiError extends Error {
  status: number
  body: string

  constructor(message: string, status: number, body: string) {
    super(message)
    this.name = 'StripeApiError'
    this.status = status
    this.body = body
  }
}

export async function stripeRequest<T>(
  secretKey: string,
  method: 'GET' | 'POST',
  path: string,
  params?: Record<string, string | number | boolean | null | undefined>,
): Promise<T> {
  const url = new URL(`https://api.stripe.com/v1${path}`)
  const headers: Record<string, string> = {
    Authorization: `Bearer ${secretKey}`,
    Accept: 'application/json',
  }

  let body: string | undefined
  if (method === 'POST') {
    headers['Content-Type'] = 'application/x-www-form-urlencoded'
    body = encodeStripeParams(params ?? {})
  } else if (params) {
    for (const [key, value] of Object.entries(flattenParams(params))) {
      url.searchParams.set(key, value)
    }
  }

  const response = await fetch(url.toString(), { method, headers, body })
  const text = await response.text()
  if (!response.ok) {
    throw new StripeApiError(
      `Stripe ${method} ${path} failed`,
      response.status,
      text,
    )
  }
  return JSON.parse(text) as T
}

function flattenParams(
  input: Record<string, unknown>,
  prefix = '',
): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null) continue
    const path = prefix ? `${prefix}[${key}]` : key
    if (typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(out, flattenParams(value as Record<string, unknown>, path))
    } else if (Array.isArray(value)) {
      value.forEach((item, index) => {
        if (item !== undefined && item !== null && typeof item === 'object') {
          Object.assign(
            out,
            flattenParams(item as Record<string, unknown>, `${path}[${index}]`),
          )
        } else if (item !== undefined && item !== null) {
          out[`${path}[${index}]`] = String(item)
        }
      })
    } else {
      out[path] = String(value)
    }
  }
  return out
}

function encodeStripeParams(
  params: Record<string, string | number | boolean | null | undefined>,
): string {
  // Support nested objects via a wider cast for Checkout session create.
  const flat = flattenParams(params as Record<string, unknown>)
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(flat)) {
    search.append(key, value)
  }
  return search.toString()
}

export type StripeCustomer = {
  id: string
  email?: string | null
  metadata?: Record<string, string>
}

export type StripeCheckoutSession = {
  id: string
  url: string | null
  mode: string
  customer?: string | null
  subscription?: string | null
  payment_intent?: string | null
  metadata?: Record<string, string>
}

export type StripeBillingPortalSession = {
  id: string
  url: string
}

export async function findOrCreateCustomer(options: {
  secretKey: string
  email: string | null
  userId: string
  existingCustomerId?: string | null
}): Promise<StripeCustomer> {
  if (options.existingCustomerId) {
    return stripeRequest<StripeCustomer>(
      options.secretKey,
      'GET',
      `/customers/${options.existingCustomerId}`,
    )
  }

  return stripeRequest<StripeCustomer>(options.secretKey, 'POST', '/customers', {
    email: options.email ?? undefined,
    'metadata[supabase_user_id]': options.userId,
  } as Record<string, string>)
}

export async function createCheckoutSession(options: {
  secretKey: string
  customerId: string
  priceId: string
  mode: 'payment' | 'subscription'
  planId: 'flow' | 'ultra'
  userId: string
  successUrl: string
  cancelUrl: string
}): Promise<StripeCheckoutSession> {
  const params: Record<string, string> = {
    mode: options.mode,
    customer: options.customerId,
    success_url: options.successUrl,
    cancel_url: options.cancelUrl,
    client_reference_id: options.userId,
    'line_items[0][price]': options.priceId,
    'line_items[0][quantity]': '1',
    'metadata[supabase_user_id]': options.userId,
    'metadata[plan_id]': options.planId,
  }
  if (options.mode === 'subscription') {
    params['subscription_data[metadata][supabase_user_id]'] = options.userId
    params['subscription_data[metadata][plan_id]'] = options.planId
  } else {
    params['payment_intent_data[metadata][supabase_user_id]'] = options.userId
    params['payment_intent_data[metadata][plan_id]'] = options.planId
  }

  return stripeRequest<StripeCheckoutSession>(
    options.secretKey,
    'POST',
    '/checkout/sessions',
    params,
  )
}

export type StripeSubscription = {
  id: string
  status?: string
  cancel_at_period_end?: boolean
  cancel_at?: number | null
  canceled_at?: number | null
  current_period_end?: number
  items?: {
    data?: Array<{ current_period_end?: number }>
  }
  metadata?: Record<string, string>
}

export async function getSubscription(
  secretKey: string,
  subscriptionId: string,
): Promise<StripeSubscription> {
  return stripeRequest<StripeSubscription>(
    secretKey,
    'GET',
    `/subscriptions/${encodeURIComponent(subscriptionId)}`,
  )
}

export type StripeInvoice = {
  id: string
  subscription?: string | { id?: string } | null
  payment_intent?: string | { id?: string } | null
}

export async function getInvoice(
  secretKey: string,
  invoiceId: string,
): Promise<StripeInvoice> {
  return stripeRequest<StripeInvoice>(
    secretKey,
    'GET',
    `/invoices/${encodeURIComponent(invoiceId)}`,
  )
}

export function invoiceSubscriptionId(
  invoice: StripeInvoice,
): string | null {
  if (typeof invoice.subscription === 'string' && invoice.subscription) {
    return invoice.subscription
  }
  if (
    invoice.subscription &&
    typeof invoice.subscription === 'object' &&
    typeof invoice.subscription.id === 'string' &&
    invoice.subscription.id
  ) {
    return invoice.subscription.id
  }
  return null
}

export async function createBillingPortalSession(options: {
  secretKey: string
  customerId: string
  returnUrl: string
}): Promise<StripeBillingPortalSession> {
  return stripeRequest<StripeBillingPortalSession>(
    options.secretKey,
    'POST',
    '/billing_portal/sessions',
    {
      customer: options.customerId,
      return_url: options.returnUrl,
    },
  )
}
