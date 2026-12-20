/** School contact intake pipeline statuses (German UI labels via statusLabel). */
export type SchoolContactStatus =
  | 'neu'
  | 'kontaktiert'
  | 'in_verhandlung'
  | 'vertrag_abgeschlossen'
  | 'abgelehnt'

export const SCHOOL_CONTACT_STATUSES: readonly SchoolContactStatus[] = [
  'neu',
  'kontaktiert',
  'in_verhandlung',
  'vertrag_abgeschlossen',
  'abgelehnt',
] as const

export interface SchoolContactInput {
  schoolName: string
  schoolType: string
  address: string
  website?: string
  contactName: string
  phone: string
  email: string
  itAdminName?: string
  itAdminEmail?: string
  itAdminPhone?: string
  estimatedUsers?: number | null
  message?: string
  referrerNote?: string
}

export interface SchoolContactRequest extends SchoolContactInput {
  id: string
  status: SchoolContactStatus
  statusNote: string | null
  statusChangedAt: string | null
  statusChangedBy: string | null
  submittedBy: string | null
  createdAt: string
  updatedAt: string
}

export interface SchoolContactStatusLogEntry {
  id: string
  requestId: string
  fromStatus: SchoolContactStatus | null
  toStatus: SchoolContactStatus
  note: string | null
  changedBy: string | null
  createdAt: string
}

export type SubmitSchoolContactResult =
  | { ok: true; id: string; status: SchoolContactStatus }
  | {
      ok: false
      reason:
        | 'validation'
        | 'invalid_email'
        | 'invalid_it_admin_email'
        | 'invalid_users'
        | 'insert_failed'
        | 'rpc_unavailable'
        | 'rate_limited'
        | 'spam'
        | 'client_missing'
    }

export type UpdateSchoolContactStatusResult =
  | {
      ok: true
      id: string
      fromStatus: SchoolContactStatus
      status: SchoolContactStatus
    }
  | {
      ok: false
      reason:
        | 'not_authenticated'
        | 'forbidden'
        | 'invalid_status'
        | 'not_found'
        | 'rpc_unavailable'
        | 'client_missing'
    }

/** Common German school types for the contact form select. */
export const SCHOOL_TYPE_OPTIONS = [
  'Gymnasium',
  'Realschule',
  'Gesamtschule',
  'Hauptschule',
  'Berufsschule / Berufskolleg',
  'Hochschule / Universität',
  'Weiterbildung / Sonstige',
] as const

export const SCHOOL_CONTACT_API_PATH = '/api/school-contact'
