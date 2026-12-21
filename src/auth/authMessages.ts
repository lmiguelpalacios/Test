/** Client-side auth form checks and German Supabase error mapping. */

export const AUTH_EMPTY_FIELDS_MESSAGE =
  'Bitte E-Mail-Adresse und Passwort eingeben.'

export const AUTH_EMPTY_EMAIL_MESSAGE = 'Bitte eine E-Mail-Adresse eingeben.'

export const AUTH_INVALID_EMAIL_MESSAGE =
  'Bitte eine gültige E-Mail-Adresse eingeben.'

export const AUTH_PASSWORD_RESET_SENT_MESSAGE =
  'Falls ein Konto zu dieser E-Mail-Adresse existiert, haben wir dir einen Link zum Zurücksetzen geschickt.'

export const AUTH_PASSWORD_UPDATED_MESSAGE =
  'Dein Passwort wurde aktualisiert. Du bist jetzt angemeldet.'

export const AUTH_NEW_PASSWORD_MIN_LENGTH = 8

export const AUTH_EMPTY_NEW_PASSWORD_MESSAGE =
  'Bitte neues Passwort und Bestätigung eingeben.'

export const AUTH_PASSWORD_TOO_SHORT_MESSAGE =
  `Das Passwort muss mindestens ${AUTH_NEW_PASSWORD_MIN_LENGTH} Zeichen haben.`

export const AUTH_PASSWORD_MISMATCH_MESSAGE =
  'Die Passwörter stimmen nicht überein.'

function isValidEmailShape(email: string): boolean {
  return email.includes('@') && !email.startsWith('@') && !email.endsWith('@')
}

export function validateAuthCredentials(
  email: string,
  password: string,
): string | null {
  const trimmedEmail = email.trim()
  if (!trimmedEmail || !password) {
    return AUTH_EMPTY_FIELDS_MESSAGE
  }
  if (!isValidEmailShape(trimmedEmail)) {
    return AUTH_INVALID_EMAIL_MESSAGE
  }
  if (password.length < 6) {
    return 'Das Passwort muss mindestens 6 Zeichen haben.'
  }
  return null
}

/** Client-side check for the „Passwort vergessen?“ email-only form. */
export function validateResetEmail(email: string): string | null {
  const trimmedEmail = email.trim()
  if (!trimmedEmail) {
    return AUTH_EMPTY_EMAIL_MESSAGE
  }
  if (!isValidEmailShape(trimmedEmail)) {
    return AUTH_INVALID_EMAIL_MESSAGE
  }
  return null
}

/** Client-side check for „Neues Passwort festlegen“. */
export function validateNewPassword(
  password: string,
  confirmPassword: string,
): string | null {
  if (!password || !confirmPassword) {
    return AUTH_EMPTY_NEW_PASSWORD_MESSAGE
  }
  if (password.length < AUTH_NEW_PASSWORD_MIN_LENGTH) {
    return AUTH_PASSWORD_TOO_SHORT_MESSAGE
  }
  if (password !== confirmPassword) {
    return AUTH_PASSWORD_MISMATCH_MESSAGE
  }
  return null
}

/**
 * True when the current URL still carries a Supabase recovery marker
 * (`type=recovery` in hash or query) — needed when PASSWORD_RECOVERY fired
 * before React subscribed to onAuthStateChange.
 */
export function locationIndicatesPasswordRecovery(
  location: Pick<Location, 'hash' | 'search'> = window.location,
): boolean {
  const hash = location.hash.startsWith('#') ? location.hash.slice(1) : location.hash
  const search = location.search.startsWith('?')
    ? location.search.slice(1)
    : location.search
  for (const raw of [hash, search]) {
    if (!raw) continue
    try {
      if (new URLSearchParams(raw).get('type') === 'recovery') return true
    } catch {
      /* ignore malformed */
    }
    if (/(?:^|&)type=recovery(?:&|$)/i.test(raw)) return true
  }
  return false
}

/** Strip auth tokens / recovery markers from the URL without reloading. */
export function clearAuthParamsFromUrl(
  historyApi: Pick<History, 'replaceState'> = window.history,
  location: Pick<Location, 'pathname' | 'search' | 'hash'> = window.location,
): void {
  if (!location.hash && !/[?&](access_token|refresh_token|type)=/.test(location.search)) {
    return
  }
  const searchParams = new URLSearchParams(
    location.search.startsWith('?') ? location.search.slice(1) : location.search,
  )
  for (const key of [
    'access_token',
    'refresh_token',
    'expires_in',
    'expires_at',
    'token_type',
    'type',
    'provider_token',
    'code',
  ]) {
    searchParams.delete(key)
  }
  const nextSearch = searchParams.toString()
  const url = `${location.pathname}${nextSearch ? `?${nextSearch}` : ''}`
  historyApi.replaceState(null, '', url)
}

/**
 * Maps common Supabase Auth English errors into clean German UI copy.
 * Unknown messages fall back to a short German default (never raw English jargon).
 */
export function mapAuthErrorMessage(raw: string | null | undefined): string {
  const message = (raw ?? '').trim()
  if (!message) {
    return 'Anmeldung fehlgeschlagen. Bitte Eingaben prüfen und erneut versuchen.'
  }

  const lower = message.toLowerCase()

  if (
    lower.includes('anonymous sign-ins are disabled') ||
    lower.includes('anonymous sign in') ||
    lower.includes('email and password')
  ) {
    return AUTH_EMPTY_FIELDS_MESSAGE
  }

  if (
    lower.includes('invalid login credentials') ||
    lower.includes('invalid credentials') ||
    lower.includes('invalid email or password')
  ) {
    return 'E-Mail oder Passwort ist falsch.'
  }

  if (
    lower.includes('user already registered') ||
    lower.includes('already been registered') ||
    lower.includes('already registered') ||
    lower.includes('email address is already')
  ) {
    return 'Diese E-Mail-Adresse ist bereits registriert. Bitte anmelden.'
  }

  if (
    lower.includes('password should be at least') ||
    lower.includes('password is too weak') ||
    lower.includes('weak password') ||
    (lower.includes('password') && lower.includes('at least'))
  ) {
    return 'Das Passwort ist zu schwach. Bitte ein längeres Passwort wählen.'
  }

  if (
    lower.includes('same password') ||
    lower.includes('should be different') ||
    (lower.includes('password') && lower.includes('different from'))
  ) {
    return 'Bitte ein neues Passwort wählen, das sich vom bisherigen unterscheidet.'
  }

  if (
    lower.includes('network') ||
    lower.includes('failed to fetch') ||
    lower.includes('fetch failed') ||
    lower.includes('networkerror')
  ) {
    return 'Netzwerkfehler. Bitte Verbindung prüfen und erneut versuchen.'
  }

  if (
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('email rate limit') ||
    lower.includes('for security purposes')
  ) {
    return 'Zu viele Versuche. Bitte kurz warten und erneut versuchen.'
  }

  if (lower.includes('email not confirmed') || lower.includes('not confirmed')) {
    return 'Bitte zuerst die Bestätigungs-E-Mail öffnen, dann anmelden.'
  }

  if (lower.includes('signup is disabled') || lower.includes('signups not allowed')) {
    return 'Registrierung ist derzeit nicht möglich.'
  }

  if (
    lower.includes('session') &&
    (lower.includes('expired') || lower.includes('missing') || lower.includes('invalid'))
  ) {
    return 'Die Sitzung ist abgelaufen. Bitte den Link erneut öffnen oder neu anfordern.'
  }

  // Keep already-German messages; otherwise use a safe fallback.
  if (/[äöüß]|bitte|fehl|passwort|e-mail|anmeld|registr/i.test(message)) {
    return message
  }

  return 'Anmeldung fehlgeschlagen. Bitte Eingaben prüfen und erneut versuchen.'
}

/**
 * Errors that would reveal whether an account exists must not reach the UI.
 * Callers should still show {@link AUTH_PASSWORD_RESET_SENT_MESSAGE}.
 */
export function isPasswordResetEnumerationError(raw: string | null | undefined): boolean {
  const lower = (raw ?? '').trim().toLowerCase()
  if (!lower) return false
  return (
    lower.includes('user not found') ||
    lower.includes('unable to validate email') ||
    lower.includes('email not found') ||
    lower.includes('user does not exist')
  )
}
