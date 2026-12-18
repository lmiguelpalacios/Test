import {
  isSchoolContactStatus,
  normalizeSchoolContactInput,
  validateSchoolContactInput,
} from './rules'
import type {
  SchoolContactInput,
  SchoolContactRequest,
  SchoolContactStatus,
  SchoolContactStatusLogEntry,
  SubmitSchoolContactResult,
  UpdateSchoolContactStatusResult,
} from './types'

const REQUESTS_KEY = 'fibuflow.demoSchoolContacts'
const LOG_KEY = 'fibuflow.demoSchoolContactStatusLog'
const DEMO_ADMIN_FLAG = 'fibuflow.demoSchoolContactAdmin'

type KvStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

let storageOverride: KvStorage | null = null

export function setDemoSchoolContactStorage(storage: KvStorage | null): void {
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

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function readJson<T>(key: string, fallback: T): T {
  const storage = getStorage()
  if (!storage) return fallback
  return safeParse<T>(storage.getItem(key), fallback)
}

function writeJson(key: string, value: unknown): void {
  const storage = getStorage()
  if (!storage) return
  try {
    storage.setItem(key, JSON.stringify(value))
  } catch {
    /* ignore */
  }
}

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `demo-school-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function readRequests(): SchoolContactRequest[] {
  const rows = readJson<SchoolContactRequest[]>(REQUESTS_KEY, [])
  return rows.filter(
    (row) =>
      row &&
      typeof row.id === 'string' &&
      isSchoolContactStatus(row.status),
  )
}

function writeRequests(rows: SchoolContactRequest[]): void {
  writeJson(REQUESTS_KEY, rows)
}

function readLog(): SchoolContactStatusLogEntry[] {
  return readJson<SchoolContactStatusLogEntry[]>(LOG_KEY, [])
}

function appendLog(
  entry: Omit<SchoolContactStatusLogEntry, 'id' | 'createdAt'> & {
    id?: string
    createdAt?: string
  },
): void {
  const next: SchoolContactStatusLogEntry = {
    id: entry.id ?? newId(),
    requestId: entry.requestId,
    fromStatus: entry.fromStatus,
    toStatus: entry.toStatus,
    note: entry.note,
    changedBy: entry.changedBy,
    createdAt: entry.createdAt ?? new Date().toISOString(),
  }
  writeJson(LOG_KEY, [next, ...readLog()].slice(0, 200))
}

/** Demo Preview treats local users as contact admins. */
export function isDemoSchoolContactAdmin(): boolean {
  const storage = getStorage()
  if (!storage) return true
  const flag = storage.getItem(DEMO_ADMIN_FLAG)
  if (flag === '0' || flag === 'false') return false
  return true
}

export function setDemoSchoolContactAdmin(enabled: boolean): void {
  const storage = getStorage()
  if (!storage) return
  storage.setItem(DEMO_ADMIN_FLAG, enabled ? '1' : '0')
}

export function submitDemoSchoolContact(
  raw: SchoolContactInput,
  submittedBy?: string | null,
): SubmitSchoolContactResult {
  const reason = validateSchoolContactInput(raw)
  if (reason) return { ok: false, reason }

  const input = normalizeSchoolContactInput(raw)
  const now = new Date().toISOString()
  const row: SchoolContactRequest = {
    id: newId(),
    ...input,
    status: 'neu',
    statusNote: null,
    statusChangedAt: null,
    statusChangedBy: null,
    submittedBy: submittedBy ?? null,
    createdAt: now,
    updatedAt: now,
  }
  writeRequests([row, ...readRequests()])
  appendLog({
    requestId: row.id,
    fromStatus: null,
    toStatus: 'neu',
    note: 'submitted',
    changedBy: submittedBy ?? null,
  })
  return { ok: true, id: row.id, status: 'neu' }
}

export function listDemoSchoolContacts(): SchoolContactRequest[] {
  return [...readRequests()].sort((a, b) =>
    a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0,
  )
}

export function updateDemoSchoolContactStatus(options: {
  id: string
  status: SchoolContactStatus
  note?: string | null
  changedBy?: string | null
}): UpdateSchoolContactStatusResult {
  if (!isSchoolContactStatus(options.status)) {
    return { ok: false, reason: 'invalid_status' }
  }
  const rows = readRequests()
  const index = rows.findIndex((row) => row.id === options.id)
  if (index < 0) return { ok: false, reason: 'not_found' }

  const prev = rows[index]!
  const now = new Date().toISOString()
  const note =
    options.note != null && options.note.trim()
      ? options.note.trim()
      : prev.statusNote
  const next: SchoolContactRequest = {
    ...prev,
    status: options.status,
    statusNote: note,
    statusChangedAt: now,
    statusChangedBy: options.changedBy ?? null,
    updatedAt: now,
  }
  rows[index] = next
  writeRequests(rows)
  appendLog({
    requestId: next.id,
    fromStatus: prev.status,
    toStatus: options.status,
    note: options.note?.trim() || null,
    changedBy: options.changedBy ?? null,
  })
  return {
    ok: true,
    id: next.id,
    fromStatus: prev.status,
    status: options.status,
  }
}

export function readDemoSchoolContactLog(
  requestId?: string,
): SchoolContactStatusLogEntry[] {
  const rows = readLog()
  if (!requestId) return rows
  return rows.filter((row) => row.requestId === requestId)
}

export function clearDemoSchoolContacts(): void {
  writeRequests([])
  writeJson(LOG_KEY, [])
}
