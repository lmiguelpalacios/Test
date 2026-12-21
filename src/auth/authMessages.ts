/** Client-side auth form checks and German Supabase error mapping. */

export const AUTH_EMPTY_FIELDS_MESSAGE =
  'Bitte E-Mail-Adresse und Passwort eingeben.'

export function validateAuthCredentials(
  email: string,
  password: string,
): string | null {
  const trimmedEmail = email.trim()
  if (!trimmedEmail || !password) {
    return AUTH_EMPTY_FIELDS_MESSAGE
  }
  if (!trimmedEmail.includes('@') || trimmedEmail.startsWith('@') || trimmedEmail.endsWith('@')) {
    return 'Bitte eine gültige E-Mail-Adresse eingeben.'
  }
  if (password.length < 6) {
    return 'Das Passwort muss mindestens 6 Zeichen haben.'
  }
  return null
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
    return 'Das Passwort ist zu schwach. Bitte mindestens 6 Zeichen wählen.'
  }

  if (
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('email rate limit')
  ) {
    return 'Zu viele Versuche. Bitte kurz warten und erneut versuchen.'
  }

  if (lower.includes('email not confirmed') || lower.includes('not confirmed')) {
    return 'Bitte zuerst die Bestätigungs-E-Mail öffnen, dann anmelden.'
  }

  if (lower.includes('signup is disabled') || lower.includes('signups not allowed')) {
    return 'Registrierung ist derzeit nicht möglich.'
  }

  // Keep already-German messages; otherwise use a safe fallback.
  if (/[äöüß]|bitte|fehl|passwort|e-mail|anmeld|registr/i.test(message)) {
    return message
  }

  return 'Anmeldung fehlgeschlagen. Bitte Eingaben prüfen und erneut versuchen.'
}
