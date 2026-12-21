/** Cent-basierte Geldbeträge — vermeidet Float-Rundungsfehler. */

export type Cents = number

export function eurosToCents(euros: number): Cents {
  if (!Number.isFinite(euros)) {
    throw new Error('Ungültiger Euro-Betrag')
  }
  return Math.round(euros * 100)
}

export function parseEuroInput(value: string): Cents | null {
  let normalized = value.trim().replace(/\s/g, '').replace('€', '')
  if (normalized === '') return null

  const hasComma = normalized.includes(',')
  const hasDot = normalized.includes('.')
  if (hasComma && hasDot) {
    // Deutsche Schreibweise: 18.400,00
    if (!/^-?\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(normalized)) return null
    normalized = normalized.replace(/\./g, '').replace(',', '.')
  } else if (hasComma) {
    normalized = normalized.replace(',', '.')
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(normalized)) {
    // 18.400 ohne Nachkommastellen = Tausenderpunkt
    normalized = normalized.replace(/\./g, '')
  }

  if (!/^-?\d+(\.\d{1,2})?$/.test(normalized)) return null
  const euros = Number(normalized)
  if (!Number.isFinite(euros)) return null
  return eurosToCents(euros)
}

export function centsToEuros(cents: Cents): number {
  return cents / 100
}

export function formatCents(cents: Cents): string {
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
  }).format(centsToEuros(cents))
}

export function addCents(...values: Cents[]): Cents {
  return values.reduce((sum, value) => sum + value, 0)
}

export function isBalanced(debitCents: Cents, creditCents: Cents): boolean {
  return debitCents === creditCents
}
