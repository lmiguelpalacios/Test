import { readDemoEntitlementGrants } from '../testGroups/localStore'
import { noticeKey, pickPendingUltraNotice } from './resolve'

const SEEN_KEY = 'fibuflow.ultraGrantNoticeSeen'

type KvStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

let storageOverride: KvStorage | null = null

export function setUltraGrantNoticeStorage(storage: KvStorage | null): void {
  storageOverride = storage
}

function getStorage(): KvStorage | null {
  if (storageOverride) return storageOverride
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage
    }
  } catch {
    /* ignore */
  }
  return null
}

export function readDemoNoticeSeenKeys(): Set<string> {
  const storage = getStorage()
  if (!storage) return new Set()
  try {
    const raw = storage.getItem(SEEN_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((item): item is string => typeof item === 'string'))
  } catch {
    return new Set()
  }
}

export function writeDemoNoticeSeenKeys(keys: Iterable<string>): void {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.setItem(SEEN_KEY, JSON.stringify([...new Set(keys)]))
  } catch {
    /* ignore */
  }
}

export function readDemoPendingUltraNotice(): { endsAt: string } | null {
  const pending = pickPendingUltraNotice(
    readDemoEntitlementGrants(),
    readDemoNoticeSeenKeys(),
    null,
  )
  return pending ? { endsAt: pending.endsAt } : null
}

export function markDemoUltraNoticeSeen(): void {
  const grants = readDemoEntitlementGrants()
  const seen = readDemoNoticeSeenKeys()
  const pending = pickPendingUltraNotice(grants, seen, null)
  if (!pending) return
  for (const key of pending.keys) seen.add(key)
  // Also mark currently covered keys so a later grant with a new startsAt can show again.
  for (const grant of grants) {
    if (pending.keys.includes(noticeKey(grant))) seen.add(noticeKey(grant))
  }
  writeDemoNoticeSeenKeys(seen)
}
