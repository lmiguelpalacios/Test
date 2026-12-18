import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import {
  HANDELS_HOST,
  isPreviewDemoBuild,
  isPreviewOnlineBranch,
  resolvePublicSupabaseEnvForBake,
} from './src/build/previewDemoBuild.ts'

function assertHandelsSupabaseUrl(rawUrl: string | undefined): void {
  const url = rawUrl?.trim()
  if (!url) return
  let hostname = ''
  try {
    hostname = new URL(url).hostname
  } catch {
    throw new Error('VITE_SUPABASE_URL is not a valid URL.')
  }
  if (hostname !== HANDELS_HOST) {
    throw new Error(
      'VITE_SUPABASE_URL must point at nordlicht-handels only (never TrueFuel or security-review).',
    )
  }
}

function requireHandelsPublicEnv(options: {
  url: string | undefined
  anonKey: string | undefined
  context: string
}): { url: string; anonKey: string } {
  const url = options.url?.trim()
  const anonKey = options.anonKey?.trim()
  if (!url || !anonKey) {
    throw new Error(
      `${options.context} build blocked — missing public Supabase env for SPA bake. ` +
        `Need Preview Variables and Secrets named VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY ` +
        `(same as Production), or Function names SUPABASE_URL + SUPABASE_ANON_KEY (anon/publishable only). ` +
        `Host must be kicwytgtrdadrhhlfrnn.supabase.co. Never service_role, never TrueFuel/security-review. ` +
        `Note: Production VITE_* does not apply to Preview builds.`,
    )
  }
  assertHandelsSupabaseUrl(url)
  if (anonKey.length < 20) {
    throw new Error(
      'Supabase anon/publishable key looks invalid (too short). Use handels anon only — never service_role.',
    )
  }
  return { url, anonKey }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), '')
  const mergedEnv = {
    ...fileEnv,
    ...process.env,
  }
  const previewDemo = isPreviewDemoBuild(mergedEnv)
  const branch = (mergedEnv.CF_PAGES_BRANCH || '').trim()
  const pagesPreviewOnline =
    mergedEnv.CF_PAGES === '1' &&
    isPreviewOnlineBranch(branch) &&
    !previewDemo

  let onlineBake: { url: string; anonKey: string } | undefined

  if (pagesPreviewOnline) {
    const resolved = resolvePublicSupabaseEnvForBake(mergedEnv)
    onlineBake = requireHandelsPublicEnv({
      url: resolved?.url,
      anonKey: resolved?.anonKey,
      context: `Preview Online allowlist branch "${branch}"`,
    })
  } else if (!previewDemo) {
    const viteUrl =
      process.env.VITE_SUPABASE_URL || fileEnv.VITE_SUPABASE_URL
    assertHandelsSupabaseUrl(viteUrl)
  }

  return {
    plugins: [react()],
    define: previewDemo
      ? {
          'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(''),
          'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(''),
          'import.meta.env.VITE_DATA_BACKEND': JSON.stringify('local'),
        }
      : onlineBake
        ? {
            // Bake from VITE_* or Preview Function SUPABASE_* (secrets available at build, redacted in logs).
            'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(onlineBake.url),
            'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(
              onlineBake.anonKey,
            ),
          }
        : undefined,
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
    },
  }
})
