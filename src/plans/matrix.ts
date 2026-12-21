import type { FeatureAvailability, FeatureRow, PlanId } from './types'

/**
 * Entitlement matrix (marketing + client gates).
 * Free’s “one task per category” is `limited` here and enforced via
 * `useEntitlement` / `claim_free_catalog_task` (see src/entitlements).
 */
export const FEATURE_MATRIX: FeatureRow[] = [
  {
    id: 'catalog_lernen_ueben',
    label: 'Lernen und Üben (Katalog)',
    description:
      'Free: eine Aufgabe pro Themenkategorie. Flow und Ultra: voller Katalog.',
    availability: {
      free: 'limited',
      flow: 'yes',
      ultra: 'yes',
    },
  },
  {
    id: 'test_groups',
    label: 'Testgruppen',
    description:
      'Plattform-Admin: Kohorten, E-Mail-Zuweisung und Ultra für 3 Monate (nicht Stripe).',
    availability: {
      free: 'no',
      flow: 'no',
      ultra: 'no',
    },
  },
  {
    id: 'private_referral',
    label: 'Privates Empfehlungsprogramm',
    description:
      'Persönlicher Link: 1 Monat Ultra bei erstem erfolgreichem Flow-Kauf oder Ultra-Abo. Keine Selbstempfehlung, keine Belohnung bei Verlängerung; Erstattung widerruft.',
    availability: {
      free: 'yes',
      flow: 'yes',
      ultra: 'yes',
    },
  },
  {
    id: 'school_contact',
    label: 'Schul-Kontaktformular',
    description:
      'Anfrage für Schulen (kein LMS). Statuspipeline für Admins; Verträge manuell außerhalb.',
    availability: {
      free: 'yes',
      flow: 'yes',
      ultra: 'yes',
    },
  },
  {
    id: 'school_admin',
    label: 'Schul-Administration',
    description:
      'Mitglieder und Klassen verwalten — mit Schul-Sitz (später; kein LMS in diesem Stand).',
    availability: {
      free: 'no',
      flow: 'school',
      ultra: 'school',
    },
  },
  {
    id: 'school_referral',
    label: 'Schul-Empfehlungsprämie',
    description:
      '100 € brutto nach erfolgreicher Vermittlung, Vertrag und Zahlung — nur manuelle Admin-Freigabe, keine automatische Auszahlung.',
    availability: {
      free: 'yes',
      flow: 'yes',
      ultra: 'yes',
    },
  },
  {
    id: 'ultra_generator',
    label: 'Aufgaben-Generator',
    description: 'Neue Übungsfälle erzeugen (nur Ultra).',
    availability: {
      free: 'no',
      flow: 'no',
      ultra: 'yes',
    },
  },
  {
    id: 'ultra_diagnosis',
    label: 'Fehlerdiagnose',
    description: 'Warum Soll, Haben oder Konto nicht passt.',
    availability: {
      free: 'no',
      flow: 'no',
      ultra: 'yes',
    },
  },
  {
    id: 'ultra_hints',
    label: 'Progressive Hinweise',
    description: 'Schrittweise Tipps ohne den vollständigen Schlüssel.',
    availability: {
      free: 'no',
      flow: 'no',
      ultra: 'yes',
    },
  },
  {
    id: 'ultra_adaptive',
    label: 'Adaptives Weiterlernen',
    description: 'Nächste Aufgabe anhand von Fehlern und Fortschritt.',
    availability: {
      free: 'no',
      flow: 'no',
      ultra: 'yes',
    },
  },
]

export function availabilityLabel(value: FeatureAvailability): string {
  switch (value) {
    case 'yes':
      return 'Enthalten'
    case 'no':
      return '—'
    case 'limited':
      return 'Begrenzt'
    case 'school':
      return 'Schul-Sitz'
  }
}

export function planHasFeature(
  planId: PlanId,
  featureId: FeatureRow['id'],
): boolean {
  const row = FEATURE_MATRIX.find((item) => item.id === featureId)
  if (!row) return false
  const value = row.availability[planId]
  return value === 'yes' || value === 'limited' || value === 'school'
}
