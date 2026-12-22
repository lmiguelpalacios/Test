/** Deutsche und punktierte Dezimalzahlen sowie kaufmännische Rundung. */

export function parseDecimalInput(value: string): number | null {
  let normalized = value.trim().replace(/\s/g, '').replace('%', '')
  if (normalized === '') return null

  // Deutsche Tausenderpunkte: 63.700,00 oder 1.980
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(normalized)) {
    normalized = normalized.replace(/\./g, '').replace(',', '.')
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(',', '.')
  }

  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

export function roundHalfUp(value: number, digits: number): number {
  if (!Number.isFinite(value) || digits < 0) {
    throw new Error('Ungültige Rundung')
  }
  const factor = 10 ** digits
  const scaled = value * factor
  const rounded = Math.round(scaled + Number.EPSILON * Math.sign(scaled || 1))
  return rounded / factor
}

export function withinTolerance(
  actual: number,
  expected: number,
  tolerance: number,
): boolean {
  return Math.abs(actual - expected) <= tolerance + 1e-9
}

export function formatDecimalDe(value: number, digits: number): string {
  return value.toLocaleString('de-DE', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

export function ratioPercent(numerator: number, denominator: number): number {
  if (denominator === 0) {
    throw new Error('Nenner darf nicht 0 sein')
  }
  return (numerator * 100) / denominator
}

export function formatEuroFromCents(amountCents: number): string {
  return (amountCents / 100).toLocaleString('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}
