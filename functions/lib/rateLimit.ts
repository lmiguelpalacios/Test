/**
 * Simple sliding-window rate limiter for public Pages Functions.
 * In-memory per isolate — good enough without a Supabase migration.
 * Tests inject a fresh store via deps.
 */

export type RateLimitStore = {
  /** Returns true when the request is allowed. */
  allow: (key: string, limit: number, windowMs: number) => boolean
}

export function createMemoryRateLimitStore(
  now: () => number = () => Date.now(),
): RateLimitStore {
  const hits = new Map<string, number[]>()

  return {
    allow(key, limit, windowMs) {
      const current = now()
      const windowStart = current - windowMs
      const prior = hits.get(key) ?? []
      const recent = prior.filter((ts) => ts > windowStart)
      if (recent.length >= limit) {
        hits.set(key, recent)
        return false
      }
      recent.push(current)
      hits.set(key, recent)
      return true
    },
  }
}

/** Shared default store for the feedback endpoint (per isolate). */
export const defaultFeedbackRateLimitStore = createMemoryRateLimitStore()
