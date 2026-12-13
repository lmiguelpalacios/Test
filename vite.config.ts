import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

const HANDELS_HOST = 'kicwytgtrdadrhhlfrnn.supabase.co'
const PAGES_PRODUCTION_BRANCH = 'main'

function isPreviewDemoBuild(): boolean {
  if (process.env.NORDLICHT_PREVIEW_BUILD === '1') return true
  if (process.env.CF_PAGES === '1') {
    const branch = (process.env.CF_PAGES_BRANCH || '').trim()
    return branch !== '' && branch !== PAGES_PRODUCTION_BRANCH
  }
  return false
}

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
      'VITE_SUPABASE_URL must point at nordlicht-handels. Preview and local demo builds must omit VITE_SUPABASE_*.',
    )
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const previewDemo = isPreviewDemoBuild()
  if (!previewDemo) {
    const fileEnv = loadEnv(mode, process.cwd(), '')
    assertHandelsSupabaseUrl(process.env.VITE_SUPABASE_URL || fileEnv.VITE_SUPABASE_URL)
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
