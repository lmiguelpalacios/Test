export {
  canManageSchoolContacts,
  listSchoolContacts,
  submitSchoolContact,
  updateSchoolContactStatus,
} from './api'
export {
  clearDemoSchoolContacts,
  isDemoSchoolContactAdmin,
  listDemoSchoolContacts,
  readDemoSchoolContactLog,
  setDemoSchoolContactAdmin,
  setDemoSchoolContactStorage,
  submitDemoSchoolContact,
  updateDemoSchoolContactStatus,
} from './localStore'
export {
  CONTRACTS_OUTSIDE_NOTE,
  isSchoolContactStatus,
  normalizeSchoolContactInput,
  statusLabel,
  validateSchoolContactInput,
} from './rules'
export {
  SCHOOL_CONTACT_API_PATH,
  SCHOOL_CONTACT_STATUSES,
  SCHOOL_TYPE_OPTIONS,
  type SchoolContactInput,
  type SchoolContactRequest,
  type SchoolContactStatus,
  type SchoolContactStatusLogEntry,
  type SubmitSchoolContactResult,
  type UpdateSchoolContactStatusResult,
} from './types'
