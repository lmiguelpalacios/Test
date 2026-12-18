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
