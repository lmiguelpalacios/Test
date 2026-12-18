/** nordlicht-handels only — never TrueFuel / security-review. */
export const HANDELS_HOST = 'kicwytgtrdadrhhlfrnn.supabase.co'

export const PAGES_PRODUCTION_BRANCH = 'main'

/**
 * Preview branches allowed to bake handels `VITE_SUPABASE_*` (Online UI for Stripe QA).
 * All other non-main CF Pages branches stay Demo (stripped). Production `main` unchanged.
 */
export const PREVIEW_ONLINE_BRANCHES = ['cursor/stripe-checkout-573c'] as const

export type PreviewBuildEnv = {
  NORDLICHT_PREVIEW_BUILD?: string
  CF_PAGES?: string
  CF_PAGES_BRANCH?: string
  VITE_SUPABASE_URL?: string
  VITE_SUPABASE_ANON_KEY?: string
  /** Pages Function runtime name — Preview often has this instead of VITE_*. */
  SUPABASE_URL?: string
  /** Pages Function runtime anon — never service_role. */
  SUPABASE_ANON_KEY?: string
  SUPABASE_SERVICE_ROLE_KEY?: string
}

export function isPreviewOnlineBranch(branch: string): boolean {
  return (PREVIEW_ONLINE_BRANCHES as readonly string[]).includes(branch)
}

/**
 * True → force Demo SPA (empty VITE_SUPABASE_*, VITE_DATA_BACKEND=local).
 * False → do not strip; bake env (Production main, or allowlisted Preview Online branch).
 *
 * Local `npm run build:preview` sets NORDLICHT_PREVIEW_BUILD=1 → always Demo.
 */
export function isPreviewDemoBuild(env: PreviewBuildEnv): boolean {
  if (env.NORDLICHT_PREVIEW_BUILD === '1') return true
  if (env.CF_PAGES === '1') {
    const branch = (env.CF_PAGES_BRANCH || '').trim()
    if (branch === '' || branch === PAGES_PRODUCTION_BRANCH) return false
    if (isPreviewOnlineBranch(branch)) return false
    return true
  }
  return false
}

export type ResolvedPublicSupabaseEnv = {
  url: string
  anonKey: string
  /** Which env names supplied the values (for errors / logs — never values). */
  source: 'vite' | 'supabase_runtime' | 'mixed'
}

function trimEnv(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * Resolve public handels URL + anon for Preview Online builds.
 * Prefer `VITE_SUPABASE_*`; fall back to Function names `SUPABASE_URL` / `SUPABASE_ANON_KEY`
 * (common on Preview). Never reads `SUPABASE_SERVICE_ROLE_KEY`.
 */
export function resolvePublicSupabaseEnvForBake(
  env: PreviewBuildEnv,
): ResolvedPublicSupabaseEnv | null {
  const viteUrl = trimEnv(env.VITE_SUPABASE_URL)
  const viteAnon = trimEnv(env.VITE_SUPABASE_ANON_KEY)
  const runtimeUrl = trimEnv(env.SUPABASE_URL)
  const runtimeAnon = trimEnv(env.SUPABASE_ANON_KEY)

  const url = viteUrl || runtimeUrl
  const anonKey = viteAnon || runtimeAnon
  if (!url || !anonKey) return null

  const source: ResolvedPublicSupabaseEnv['source'] =
    viteUrl && viteAnon
      ? 'vite'
      : !viteUrl && !viteAnon
        ? 'supabase_runtime'
        : 'mixed'

  return { url, anonKey, source }
}
