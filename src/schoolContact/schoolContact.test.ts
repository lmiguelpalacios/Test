import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  CONTRACTS_OUTSIDE_NOTE,
  SCHOOL_CONTACT_STATUSES,
  clearDemoSchoolContacts,
  isSchoolContactStatus,
  listDemoSchoolContacts,
  normalizeSchoolContactInput,
  readDemoSchoolContactLog,
  setDemoSchoolContactAdmin,
  setDemoSchoolContactStorage,
  statusLabel,
  submitDemoSchoolContact,
  updateDemoSchoolContactStatus,
  validateSchoolContactInput,
} from './index'

function createMemoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear() {
      map.clear()
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null
    },
    key(index: number) {
      return [...map.keys()][index] ?? null
    },
    removeItem(key: string) {
      map.delete(key)
    },
    setItem(key: string, value: string) {
      map.set(key, value)
    },
  }
}

const validInput = {
  schoolName: 'Nordlicht Gymnasium',
  schoolType: 'Gymnasium',
  address: 'Hafenstraße 1, 20095 Hamburg',
  website: 'https://example.schule',
  contactName: 'Anna Lehrer',
  phone: '+49 40 123456',
  email: 'anna@example.schule',
  itAdminName: 'IT Team',
  itAdminEmail: 'it@example.schule',
  estimatedUsers: 120,
  message: 'Interesse an Klassenlizenzen',
  referrerNote: 'Kollegin Müller',
}

describe('school contact validation', () => {
  it('accepts a complete intake payload', () => {
    expect(validateSchoolContactInput(validInput)).toBeNull()
    const normalized = normalizeSchoolContactInput({
      ...validInput,
      email: '  Anna@Example.Schule ',
    })
    expect(normalized.email).toBe('anna@example.schule')
    expect(normalized.estimatedUsers).toBe(120)
  })

  it('rejects missing required fields and bad emails', () => {
    expect(
      validateSchoolContactInput({ ...validInput, schoolName: '  ' }),
    ).toBe('validation')
    expect(
      validateSchoolContactInput({ ...validInput, email: 'not-an-email' }),
    ).toBe('invalid_email')
    expect(
      validateSchoolContactInput({
        ...validInput,
        itAdminEmail: 'bad',
      }),
    ).toBe('invalid_it_admin_email')
    expect(
      validateSchoolContactInput({ ...validInput, estimatedUsers: 0 }),
    ).toBe('invalid_users')
  })

  it('labels all pipeline statuses in German', () => {
    expect(SCHOOL_CONTACT_STATUSES).toEqual([
      'neu',
      'kontaktiert',
      'in_verhandlung',
      'vertrag_abgeschlossen',
      'abgelehnt',
    ])
    expect(statusLabel('neu')).toBe('Neu')
    expect(statusLabel('kontaktiert')).toBe('Kontaktiert')
    expect(statusLabel('in_verhandlung')).toBe('In Verhandlung')
    expect(statusLabel('vertrag_abgeschlossen')).toBe(
      'Vertrag abgeschlossen',
    )
    expect(statusLabel('abgelehnt')).toBe('Abgelehnt')
    expect(isSchoolContactStatus('neu')).toBe(true)
    expect(isSchoolContactStatus('lms')).toBe(false)
  })

  it('documents that contracts stay outside the platform', () => {
    expect(CONTRACTS_OUTSIDE_NOTE.toLowerCase()).toContain('manuell')
    expect(CONTRACTS_OUTSIDE_NOTE.toLowerCase()).toContain('außerhalb')
  })
})

describe('demo school contact pipeline', () => {
  beforeEach(() => {
    setDemoSchoolContactStorage(createMemoryStorage())
    clearDemoSchoolContacts()
    setDemoSchoolContactAdmin(true)
  })

  afterEach(() => {
    setDemoSchoolContactStorage(null)
  })

  it('stores submissions as Neu and advances status', () => {
    const submitted = submitDemoSchoolContact(validInput, 'demo-user')
    expect(submitted.ok).toBe(true)
    if (!submitted.ok) return

    const listed = listDemoSchoolContacts()
    expect(listed).toHaveLength(1)
    expect(listed[0]?.status).toBe('neu')
    expect(listed[0]?.schoolName).toBe('Nordlicht Gymnasium')
    expect(listed[0]?.referrerNote).toBe('Kollegin Müller')

    const updated = updateDemoSchoolContactStatus({
      id: submitted.id,
      status: 'kontaktiert',
      note: 'Telefonat geführt',
      changedBy: 'demo-admin',
    })
    expect(updated.ok).toBe(true)
    if (!updated.ok) return
    expect(updated.fromStatus).toBe('neu')
    expect(updated.status).toBe('kontaktiert')

    const after = listDemoSchoolContacts()[0]
    expect(after?.status).toBe('kontaktiert')
    expect(after?.statusNote).toBe('Telefonat geführt')

    const log = readDemoSchoolContactLog(submitted.id)
    expect(log[0]?.toStatus).toBe('kontaktiert')
    expect(log.some((entry) => entry.toStatus === 'neu')).toBe(true)
  })

  it('supports the full manual pipeline without LMS side effects', () => {
    const submitted = submitDemoSchoolContact(validInput)
    expect(submitted.ok).toBe(true)
    if (!submitted.ok) return

    for (const status of [
      'kontaktiert',
      'in_verhandlung',
      'vertrag_abgeschlossen',
    ] as const) {
      const result = updateDemoSchoolContactStatus({
        id: submitted.id,
        status,
      })
      expect(result.ok).toBe(true)
    }
    expect(listDemoSchoolContacts()[0]?.status).toBe('vertrag_abgeschlossen')

    const rejected = submitDemoSchoolContact({
      ...validInput,
      schoolName: 'Andere Schule',
      email: 'other@example.schule',
    })
    expect(rejected.ok).toBe(true)
    if (!rejected.ok) return
    const decline = updateDemoSchoolContactStatus({
      id: rejected.id,
      status: 'abgelehnt',
      note: 'Kein Budget',
    })
    expect(decline.ok).toBe(true)
    expect(
      listDemoSchoolContacts().find((row) => row.id === rejected.id)?.status,
    ).toBe('abgelehnt')
  })

  it('rejects unknown ids', () => {
    const result = updateDemoSchoolContactStatus({
      id: 'missing',
      status: 'kontaktiert',
    })
    expect(result).toEqual({ ok: false, reason: 'not_found' })
  })
})
