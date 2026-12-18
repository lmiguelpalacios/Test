import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import {
  HANDELS_HOST,
  isPreviewDemoBuild,
  isPreviewOnlineBranch,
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
}): void {
  const url = options.url?.trim()
  const anonKey = options.anonKey?.trim()
  if (!url || !anonKey) {
    const missing = [
      !url ? 'VITE_SUPABASE_URL' : null,
      !anonKey ? 'VITE_SUPABASE_ANON_KEY' : null,
    ].filter(Boolean)
    throw new Error(
      `${options.context} build blocked — missing Cloudflare Pages Preview env: ${missing.join(', ')}. ` +
        `Set them to nordlicht-handels only (host kicwytgtrdadrhhlfrnn.supabase.co; anon/publishable key only — never service_role, never TrueFuel/security-review). ` +
        `CI stays red until those Preview build vars exist, then redeploy this branch.`,
    )
  }
  assertHandelsSupabaseUrl(url)
  if (anonKey.length < 20) {
    throw new Error(
      'VITE_SUPABASE_ANON_KEY looks invalid (too short). Use handels anon/publishable only — never service_role.',
    )
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const previewDemo = isPreviewDemoBuild(process.env)
  const branch = (process.env.CF_PAGES_BRANCH || '').trim()
  const fileEnv = loadEnv(mode, process.cwd(), '')
  const viteUrl = process.env.VITE_SUPABASE_URL || fileEnv.VITE_SUPABASE_URL
  const viteAnon =
    process.env.VITE_SUPABASE_ANON_KEY || fileEnv.VITE_SUPABASE_ANON_KEY

  if (!previewDemo) {
    if (
      process.env.CF_PAGES === '1' &&
      isPreviewOnlineBranch(branch)
    ) {
      requireHandelsPublicEnv({
        url: viteUrl,
        anonKey: viteAnon,
        context: `Preview Online allowlist branch "${branch}"`,
      })
    } else {
      assertHandelsSupabaseUrl(viteUrl)
    }
  }

  return {
    plugins: [react()],
    define: previewDemo
      ? {
          'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(''),
          'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(''),
          'import.meta.env.VITE_DATA_BACKEND': JSON.stringify('local'),
        }
      : undefined,
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
    },
  }
})
