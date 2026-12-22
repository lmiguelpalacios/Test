/**
 * Steuerliche 40-%–90-%-Regel beim Vollamortisations-Leasing
 * (ohne besondere Kauf-/Verlängerungsoption, ohne Spezialleasing).
 *
 * Korridor ≥ 40 % bis ≤ 90 % der betriebsgewöhnlichen Nutzungsdauer
 * → wirtschaftlicher Eigentümer: Leasinggeber.
 * Außerhalb (< 40 % oder > 90 %) → Leasingnehmer.
 */
export type LeasingEconomicOwner = 'leasinggeber' | 'leasingnehmer'

export function leasingEconomicOwnerFromGrundmietanteil(
  grundmietanteilPercent: number,
): LeasingEconomicOwner {
  if (!Number.isFinite(grundmietanteilPercent)) {
    throw new Error('Grundmietanteil muss eine endliche Zahl sein.')
  }
  if (grundmietanteilPercent >= 40 && grundmietanteilPercent <= 90) {
    return 'leasinggeber'
  }
  return 'leasingnehmer'
}
