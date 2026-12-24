import { readDemoEntitlementGrants } from '../testGroups/localStore'
import {
  noticeKey,
  pickPendingUltraNotice,
  type UltraNoticeUnlock,
} from './resolve'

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

export function readDemoPendingUltraNotice(): {
  endsAt: string
  unlocks: UltraNoticeUnlock[]
} | null {
  const grants = readDemoEntitlementGrants()
  const pending = pickPendingUltraNotice(
    grants,
    readDemoNoticeSeenKeys(),
    null,
  )
  if (!pending) return null
  const unlocks: UltraNoticeUnlock[] = []
  for (const grant of grants) {
    if (!pending.keys.includes(noticeKey(grant))) continue
    unlocks.push({ entitlementId: grant.id, grantStartsAt: grant.startsAt })
  }
  return { endsAt: pending.endsAt, unlocks }
}

export function markDemoUltraNoticeSeen(unlocks: UltraNoticeUnlock[]): void {
  const seen = readDemoNoticeSeenKeys()
  for (const unlock of unlocks) {
    seen.add(`${unlock.entitlementId}:${unlock.grantStartsAt}`)
  }
  writeDemoNoticeSeenKeys(seen)
}
