import {
  DEFAULT_STRIPE_PRICE_FLOW,
  DEFAULT_STRIPE_PRICE_ULTRA,
} from '../../src/stripe/prices'

export type StripeEnv = {
  STRIPE_SECRET_KEY?: string
  STRIPE_WEBHOOK_SECRET?: string
  STRIPE_PUBLISHABLE_KEY?: string
  /** Optional client publishable via Vite; Worker may also expose it. */
  VITE_STRIPE_PUBLISHABLE_KEY?: string
  STRIPE_PRICE_FLOW?: string
  STRIPE_PRICE_ULTRA?: string
  /** Runtime Supabase URL for JWT verify + service writes (not VITE_). */
  SUPABASE_URL?: string
  SUPABASE_ANON_KEY?: string
  SUPABASE_SERVICE_ROLE_KEY?: string
  /** Optional absolute app origin override for success/cancel URLs. */
  APP_ORIGIN?: string
}

export type ResolvedStripeConfig = {
  secretKey: string
  webhookSecret: string
  publishableKey: string | null
  prices: { flow: string; ultra: string }
  supabaseUrl: string
  supabaseAnonKey: string
  supabaseServiceRoleKey: string
}

export function isTestSecretKey(key: string): boolean {
  return key.startsWith('sk_test_')
}

export function missingStripeSecretNames(env: StripeEnv): string[] {
  const missing: string[] = []
  if (!env.STRIPE_SECRET_KEY?.trim()) missing.push('STRIPE_SECRET_KEY')
  if (!env.STRIPE_WEBHOOK_SECRET?.trim()) missing.push('STRIPE_WEBHOOK_SECRET')
  if (!env.SUPABASE_URL?.trim()) missing.push('SUPABASE_URL')
  if (!env.SUPABASE_ANON_KEY?.trim()) missing.push('SUPABASE_ANON_KEY')
  if (!env.SUPABASE_SERVICE_ROLE_KEY?.trim()) missing.push('SUPABASE_SERVICE_ROLE_KEY')
  return missing
}

export function resolveStripeConfig(
  env: StripeEnv,
):
  | { ok: true; config: ResolvedStripeConfig }
  | { ok: false; missing: string[]; reason: string } {
  const missing = missingStripeSecretNames(env)
  if (missing.length > 0) {
    return { ok: false, missing, reason: 'missing_secrets' }
  }

  const secretKey = env.STRIPE_SECRET_KEY!.trim()
  if (!isTestSecretKey(secretKey)) {
    return {
      ok: false,
      missing: [],
      reason: 'live_key_rejected',
    }
  }

  return {
    ok: true,
    config: {
      secretKey,
      webhookSecret: env.STRIPE_WEBHOOK_SECRET!.trim(),
      publishableKey:
        env.STRIPE_PUBLISHABLE_KEY?.trim() ||
        env.VITE_STRIPE_PUBLISHABLE_KEY?.trim() ||
        null,
      prices: {
        flow: env.STRIPE_PRICE_FLOW?.trim() || DEFAULT_STRIPE_PRICE_FLOW,
        ultra: env.STRIPE_PRICE_ULTRA?.trim() || DEFAULT_STRIPE_PRICE_ULTRA,
      },
      supabaseUrl: env.SUPABASE_URL!.trim().replace(/\/$/, ''),
      supabaseAnonKey: env.SUPABASE_ANON_KEY!.trim(),
      supabaseServiceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
    },
  }
}
