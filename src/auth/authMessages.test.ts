import { describe, expect, it } from 'vitest'
import {
  AUTH_EMPTY_FIELDS_MESSAGE,
  mapAuthErrorMessage,
  validateAuthCredentials,
} from './authMessages'

describe('Auth-Validierung und deutsche Fehlermeldung', () => {
  it('blockiert leere E-Mail oder Passwort clientseitig', () => {
    expect(validateAuthCredentials('', '')).toBe(AUTH_EMPTY_FIELDS_MESSAGE)
    expect(validateAuthCredentials('   ', 'geheim')).toBe(AUTH_EMPTY_FIELDS_MESSAGE)
    expect(validateAuthCredentials('a@b.de', '')).toBe(AUTH_EMPTY_FIELDS_MESSAGE)
    expect(validateAuthCredentials('a@b.de', 'geheim')).toBeNull()
  })

  it('prüft grob ungültige E-Mail und zu kurzes Passwort', () => {
    expect(validateAuthCredentials('ohne-at', 'geheim')).toMatch(/gültige E-Mail/i)
    expect(validateAuthCredentials('a@b.de', '123')).toMatch(/6 Zeichen/i)
  })

  it('mappt typische Supabase-Auth-Fehler ins Deutsche', () => {
    expect(mapAuthErrorMessage('Anonymous sign-ins are disabled')).toBe(
      AUTH_EMPTY_FIELDS_MESSAGE,
    )
    expect(mapAuthErrorMessage('Invalid login credentials')).toMatch(/falsch/i)
    expect(mapAuthErrorMessage('User already registered')).toMatch(/bereits registriert/i)
    expect(
      mapAuthErrorMessage('Password should be at least 6 characters'),
    ).toMatch(/schwach|6 Zeichen/i)
    expect(mapAuthErrorMessage('Email rate limit exceeded')).toMatch(/warten/i)
    expect(mapAuthErrorMessage('Email not confirmed')).toMatch(/Bestätigungs/i)
  })

  it('liefert keinen rohen englischen Fallback für unbekannte Fehler', () => {
    const mapped = mapAuthErrorMessage('Something went wrong in Auth service')
    expect(mapped.toLowerCase()).not.toContain('something went wrong')
    expect(mapped).toMatch(/Anmeldung fehlgeschlagen/i)
  })
})
