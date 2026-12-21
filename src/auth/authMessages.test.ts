import { describe, expect, it } from 'vitest'
import {
  AUTH_EMPTY_EMAIL_MESSAGE,
  AUTH_EMPTY_FIELDS_MESSAGE,
  AUTH_EMPTY_NEW_PASSWORD_MESSAGE,
  AUTH_INVALID_EMAIL_MESSAGE,
  AUTH_NEW_PASSWORD_MIN_LENGTH,
  AUTH_PASSWORD_MISMATCH_MESSAGE,
  AUTH_PASSWORD_RESET_SENT_MESSAGE,
  AUTH_PASSWORD_TOO_SHORT_MESSAGE,
  clearAuthParamsFromUrl,
  isPasswordResetEnumerationError,
  locationIndicatesPasswordRecovery,
  mapAuthErrorMessage,
  validateAuthCredentials,
  validateNewPassword,
  validateResetEmail,
} from './authMessages'

describe('Auth-Validierung und deutsche Fehlermeldung', () => {
  it('blockiert leere E-Mail oder Passwort clientseitig', () => {
    expect(validateAuthCredentials('', '')).toBe(AUTH_EMPTY_FIELDS_MESSAGE)
    expect(validateAuthCredentials('   ', 'geheim')).toBe(AUTH_EMPTY_FIELDS_MESSAGE)
    expect(validateAuthCredentials('a@b.de', '')).toBe(AUTH_EMPTY_FIELDS_MESSAGE)
    expect(validateAuthCredentials('a@b.de', 'geheim')).toBeNull()
  })

  it('prüft grob ungültige E-Mail und zu kurzes Passwort', () => {
    expect(validateAuthCredentials('ohne-at', 'geheim')).toBe(AUTH_INVALID_EMAIL_MESSAGE)
    expect(validateAuthCredentials('a@b.de', '123')).toMatch(/6 Zeichen/i)
  })

  it('validiert Reset-E-Mail ohne Netzwerkbedarf', () => {
    expect(validateResetEmail('')).toBe(AUTH_EMPTY_EMAIL_MESSAGE)
    expect(validateResetEmail('   ')).toBe(AUTH_EMPTY_EMAIL_MESSAGE)
    expect(validateResetEmail('ohne-at')).toBe(AUTH_INVALID_EMAIL_MESSAGE)
    expect(validateResetEmail('@domain.de')).toBe(AUTH_INVALID_EMAIL_MESSAGE)
    expect(validateResetEmail('user@')).toBe(AUTH_INVALID_EMAIL_MESSAGE)
    expect(validateResetEmail('user@domain.de')).toBeNull()
  })

  it('validiert neues Passwort inkl. Mindestlänge und Übereinstimmung', () => {
    expect(validateNewPassword('', '')).toBe(AUTH_EMPTY_NEW_PASSWORD_MESSAGE)
    expect(validateNewPassword('kurz', 'kurz')).toBe(AUTH_PASSWORD_TOO_SHORT_MESSAGE)
    expect(
      validateNewPassword('a'.repeat(AUTH_NEW_PASSWORD_MIN_LENGTH - 1), 'a'.repeat(7)),
    ).toBe(AUTH_PASSWORD_TOO_SHORT_MESSAGE)
    expect(validateNewPassword('geheimnis1', 'anders123')).toBe(AUTH_PASSWORD_MISMATCH_MESSAGE)
    expect(validateNewPassword('geheimnis1', 'geheimnis1')).toBeNull()
    expect(AUTH_PASSWORD_RESET_SENT_MESSAGE).toMatch(/Falls ein Konto/i)
  })

  it('mappt typische Supabase-Auth-Fehler ins Deutsche', () => {
    expect(mapAuthErrorMessage('Anonymous sign-ins are disabled')).toBe(
      AUTH_EMPTY_FIELDS_MESSAGE,
    )
    expect(mapAuthErrorMessage('Invalid login credentials')).toMatch(/falsch/i)
    expect(mapAuthErrorMessage('User already registered')).toMatch(/bereits registriert/i)
    expect(
      mapAuthErrorMessage('Password should be at least 6 characters'),
    ).toMatch(/schwach|länger/i)
    expect(mapAuthErrorMessage('Email rate limit exceeded')).toMatch(/warten/i)
    expect(mapAuthErrorMessage('For security purposes, you can only request this after')).toMatch(
      /warten/i,
    )
    expect(mapAuthErrorMessage('Network error')).toMatch(/Netzwerkfehler/i)
    expect(mapAuthErrorMessage('Email not confirmed')).toMatch(/Bestätigungs/i)
  })

  it('liefert keinen rohen englischen Fallback für unbekannte Fehler', () => {
    const mapped = mapAuthErrorMessage('Something went wrong in Auth service')
    expect(mapped.toLowerCase()).not.toContain('something went wrong')
    expect(mapped).toMatch(/Anmeldung fehlgeschlagen/i)
  })

  it('erkennt Enumerationsfehler beim Passwort-Reset', () => {
    expect(isPasswordResetEnumerationError('User not found')).toBe(true)
    expect(isPasswordResetEnumerationError('Email rate limit exceeded')).toBe(false)
  })

  it('erkennt Recovery-Marker in Hash und Query', () => {
    expect(
      locationIndicatesPasswordRecovery({
        hash: '#access_token=abc&type=recovery&refresh_token=xyz',
        search: '',
      }),
    ).toBe(true)
    expect(
      locationIndicatesPasswordRecovery({
        hash: '',
        search: '?type=recovery&access_token=abc',
      }),
    ).toBe(true)
    expect(
      locationIndicatesPasswordRecovery({
        hash: '#access_token=abc&type=signup',
        search: '',
      }),
    ).toBe(false)
  })

  it('entfernt Auth-Fragmente aus der URL per replaceState', () => {
    const calls: string[] = []
    clearAuthParamsFromUrl(
      {
        replaceState(_state, _title, url) {
          calls.push(String(url))
        },
      },
      {
        pathname: '/',
        search: '',
        hash: '#access_token=tok&type=recovery&refresh_token=r',
      },
    )
    expect(calls).toEqual(['/'])
  })
})
