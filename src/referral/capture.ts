const PENDING_REF_KEY = 'fibuflow.pendingReferralCode'

type KvStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

let storageOverride: KvStorage | null = null

/** Test helper — inject memory storage under Vitest. */
export function setReferralCaptureStorage(storage: KvStorage | null): void {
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

export function normalizeReferralCode(raw: string | null | undefined): string | null {
  if (!raw) return null
  const code = raw.trim().toUpperCase()
  if (!/^[A-Z0-9]{6,12}$/.test(code)) return null
  return code
}

/** Persist ?ref=CODE from the landing URL until attribution succeeds. */
export function captureReferralCodeFromSearch(
  search: string,
): string | null {
  const params = new URLSearchParams(
    search.startsWith('?') ? search.slice(1) : search,
  )
  const code = normalizeReferralCode(params.get('ref'))
  if (!code) return null
  const storage = getStorage()
  if (storage) {
    try {
      storage.setItem(PENDING_REF_KEY, code)
    } catch {
      /* ignore */
    }
  }
  return code
}

export function readPendingReferralCode(): string | null {
  const storage = getStorage()
  if (!storage) return null
  return normalizeReferralCode(storage.getItem(PENDING_REF_KEY))
}

export function clearPendingReferralCode(): void {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.removeItem(PENDING_REF_KEY)
  } catch {
    /* ignore */
  }
}

/** Build a shareable personal referral link. */
export function buildReferralShareUrl(
  origin: string,
  code: string,
): string {
  const base = origin.replace(/\/$/, '')
  return `${base}/empfehlung?ref=${encodeURIComponent(code)}`
}
