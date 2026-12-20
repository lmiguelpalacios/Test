import {
  SCHOOL_CONTACT_STATUSES,
  type SchoolContactInput,
  type SchoolContactStatus,
  type SubmitSchoolContactResult,
} from './types'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const LENGTH_LIMITS: Array<[keyof SchoolContactInput, number]> = [
  ['schoolName', 200],
  ['schoolType', 120],
  ['address', 500],
  ['website', 300],
  ['contactName', 160],
  ['phone', 60],
  ['email', 254],
  ['itAdminName', 160],
  ['itAdminEmail', 254],
  ['itAdminPhone', 60],
  ['message', 4000],
  ['referrerNote', 300],
]

export function isSchoolContactStatus(
  value: unknown,
): value is SchoolContactStatus {
  return (
    typeof value === 'string' &&
    (SCHOOL_CONTACT_STATUSES as readonly string[]).includes(value)
  )
}

export function statusLabel(status: SchoolContactStatus): string {
  switch (status) {
    case 'neu':
      return 'Neu'
    case 'kontaktiert':
      return 'Kontaktiert'
    case 'in_verhandlung':
      return 'In Verhandlung'
    case 'vertrag_abgeschlossen':
      return 'Vertrag abgeschlossen'
    case 'abgelehnt':
      return 'Abgelehnt'
  }
}

export function normalizeSchoolContactInput(
  input: SchoolContactInput,
): SchoolContactInput {
  const trim = (value: string | undefined) => (value ?? '').trim()
  const optional = (value: string | undefined) => {
    const next = trim(value)
    return next.length > 0 ? next : undefined
  }
  const users =
    input.estimatedUsers == null || Number.isNaN(Number(input.estimatedUsers))
      ? null
      : Math.floor(Number(input.estimatedUsers))

  return {
    schoolName: trim(input.schoolName),
    schoolType: trim(input.schoolType),
    address: trim(input.address),
    website: optional(input.website),
    contactName: trim(input.contactName),
    phone: trim(input.phone),
    email: trim(input.email).toLowerCase(),
    itAdminName: optional(input.itAdminName),
    itAdminEmail: optional(input.itAdminEmail)?.toLowerCase(),
    itAdminPhone: optional(input.itAdminPhone),
    estimatedUsers: users && users > 0 ? users : null,
    message: optional(input.message),
    referrerNote: optional(input.referrerNote),
  }
}

export function validateSchoolContactInput(
  raw: SchoolContactInput,
): Extract<SubmitSchoolContactResult, { ok: false }>['reason'] | null {
  const input = normalizeSchoolContactInput(raw)
  if (
    !input.schoolName ||
    !input.schoolType ||
    !input.address ||
    !input.contactName ||
    !input.phone ||
    !input.email
  ) {
    return 'validation'
  }
  for (const [key, max] of LENGTH_LIMITS) {
    const value = input[key]
    if (typeof value === 'string' && value.length > max) {
      return 'validation'
    }
  }
  if (!EMAIL_RE.test(input.email)) return 'invalid_email'
  if (input.itAdminEmail && !EMAIL_RE.test(input.itAdminEmail)) {
    return 'invalid_it_admin_email'
  }
  if (
    raw.estimatedUsers != null &&
    String(raw.estimatedUsers).trim() !== '' &&
    (input.estimatedUsers == null || input.estimatedUsers <= 0)
  ) {
    return 'invalid_users'
  }
  return null
}

/** Manual contracts stay outside the platform — status only. */
export const CONTRACTS_OUTSIDE_NOTE =
  'Verträge werden manuell außerhalb der Plattform geschlossen. Hier nur Statuspflege.'
