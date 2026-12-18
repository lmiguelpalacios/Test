import {
  bookingLineKey,
  sameBookingLineSet,
  type BookingLine,
  type CanonicalBookingSide,
} from '../../accounting/booking'
import { formatCents } from '../../accounting/money'
import { calculateTaxCents, isTaxLineAccount } from '../../accounting/vat'
import type {
  DiagnoseInput,
  DiagnosisContext,
  DiagnosisFinding,
  DiagnosisKind,
  DiagnosisResult,
} from './types'

/** Points per expected line: exact = full, clear single-diff = half. */
const POINTS_PER_LINE = 2
const PARTIAL_POINTS = 1

type Slot = {
  line: BookingLine
  index: number
  used: boolean
}

type PairKind =
  | 'match'
  | 'side_swap'
  | 'wrong_amount'
  | 'wrong_vat_rate'
  | 'net_gross_mixup'
  | 'wrong_account'

type PairCandidate = {
  actualIndex: number
  expectedIndex: number
  kind: PairKind
  priority: number
}

const PAIR_PRIORITY: Record<PairKind, number> = {
  match: 0,
  side_swap: 1,
  wrong_vat_rate: 2,
  net_gross_mixup: 3,
  wrong_amount: 4,
  wrong_account: 5,
}

/**
 * Diagnose wrong booking lines against an expected Ultra key.
 * Conservative: only high-confidence structural findings; no invented accounts.
 */
export function diagnoseBookingLines(input: DiagnoseInput): DiagnosisResult {
  const { actual, expected, context } = input
  const maxPoints = Math.max(expected.length, 1) * POINTS_PER_LINE

  if (sameBookingLineSet(actual, expected)) {
    return {
      fullyCorrect: true,
      score: maxPoints,
      maxPoints,
      findings: remapExactMatches(actual, expected),
      summary: 'Vollständig richtig — Konto, Betrag und Soll/Haben stimmen.',
    }
  }

  if (isFullSideSwap(actual, expected)) {
    const findings: DiagnosisFinding[] = [
      finding({
        kind: 'side_swap',
        message:
          'Soll und Haben sind in allen Zeilen vertauscht. Konten und Beträge stimmen, die Seiten nicht.',
        points: expected.length * PARTIAL_POINTS,
        maxPoints,
      }),
    ]
    return {
      fullyCorrect: false,
      score: expected.length * PARTIAL_POINTS,
      maxPoints,
      findings,
      summary: partialSummary(expected.length * PARTIAL_POINTS, maxPoints),
    }
  }

  const actualSlots: Slot[] = actual.map((line, index) => ({
    line,
    index,
    used: false,
  }))
  const expectedSlots: Slot[] = expected.map((line, index) => ({
    line,
    index,
    used: false,
  }))

  const findings: DiagnosisFinding[] = []

  // Pass 1 — exact matches
  for (const a of actualSlots) {
    if (a.used) continue
    const key = bookingLineKey(a.line)
    const match = expectedSlots.find((e) => !e.used && bookingLineKey(e.line) === key)
    if (!match) continue
    a.used = true
    match.used = true
    findings.push(
      finding({
        kind: 'match',
        message: `Zeile ${a.line.accountNumber} (${sideLabel(a.line.side)}, ${formatCents(a.line.amountCents)}) stimmt.`,
        actualIndex: a.index,
        expectedIndex: match.index,
        accountNumber: a.line.accountNumber,
        points: POINTS_PER_LINE,
        maxPoints: POINTS_PER_LINE,
      }),
    )
  }

  // Pass 2 — unique single-diff pairs only
  const candidates = collectUniquePairs(actualSlots, expectedSlots, context)
  for (const pair of candidates) {
    const a = actualSlots[pair.actualIndex]
    const e = expectedSlots[pair.expectedIndex]
    if (!a || !e || a.used || e.used) continue
    a.used = true
    e.used = true
    findings.push(buildPairFinding(a, e, pair.kind, context))
  }

  // Pass 3 — remaining expected → missing
  for (const e of expectedSlots) {
    if (e.used) continue
    if (isTaxLineAccount(e.line.accountNumber) && context.vatRate > 0) {
      findings.push(
        finding({
          kind: 'missing_vat',
          message: `USt-Zeile fehlt: Konto ${e.line.accountNumber} (${sideLabel(e.line.side)}, ${formatCents(e.line.amountCents)}).`,
          expectedIndex: e.index,
          accountNumber: e.line.accountNumber,
          points: 0,
          maxPoints: POINTS_PER_LINE,
        }),
      )
    } else {
      findings.push(
        finding({
          kind: 'missing_line',
          message: `Zeile fehlt: Konto ${e.line.accountNumber} (${sideLabel(e.line.side)}, ${formatCents(e.line.amountCents)}).`,
          expectedIndex: e.index,
          accountNumber: e.line.accountNumber,
          points: 0,
          maxPoints: POINTS_PER_LINE,
        }),
      )
    }
  }

  // Pass 4 — remaining actual → extra
  for (const a of actualSlots) {
    if (a.used) continue
    findings.push(
      finding({
        kind: 'extra_line',
        message: `Zusätzliche Zeile: Konto ${a.line.accountNumber} (${sideLabel(a.line.side)}, ${formatCents(a.line.amountCents)}).`,
        actualIndex: a.index,
        accountNumber: a.line.accountNumber,
        points: 0,
        maxPoints: 0,
      }),
    )
  }

  // No unique single-diff pairs and no exact matches: keep factual missing/extra,
  // but mark unclear so the UI does not invent a cause (Konto vs Betrag vs Seite).
  const matchedCount = findings.filter((item) => item.kind === 'match').length
  const clearDiffCount = findings.filter((item) =>
    (
      [
        'side_swap',
        'wrong_account',
        'wrong_amount',
        'wrong_vat_rate',
        'net_gross_mixup',
      ] as DiagnosisKind[]
    ).includes(item.kind),
  ).length
  const missingCount = findings.filter(
    (item) => item.kind === 'missing_line' || item.kind === 'missing_vat',
  ).length
  const extraCount = findings.filter((item) => item.kind === 'extra_line').length
  if (
    matchedCount === 0 &&
    clearDiffCount === 0 &&
    missingCount > 0 &&
    extraCount > 0
  ) {
    findings.unshift(
      finding({
        kind: 'unclear',
        message:
          'Die Abweichung lässt sich nicht eindeutig zuordnen (Konto, Seite oder Betrag). Keine spekulative Diagnose.',
        points: 0,
        maxPoints: 0,
      }),
    )
  }

  const score = findings.reduce((sum, item) => sum + item.points, 0)
  const clamped = Math.min(score, maxPoints)

  return {
    fullyCorrect: false,
    score: clamped,
    maxPoints,
    findings,
    summary: partialSummary(clamped, maxPoints),
  }
}

function remapExactMatches(
  actual: readonly BookingLine[],
  expected: readonly BookingLine[],
): DiagnosisFinding[] {
  const remaining = actual.map((line, index) => ({ line, index, used: false }))
  return expected.map((line, expectedIndex) => {
    const key = bookingLineKey(line)
    const hit = remaining.find((slot) => !slot.used && bookingLineKey(slot.line) === key)
    if (hit) hit.used = true
    return finding({
      kind: 'match',
      message: `Zeile ${line.accountNumber} (${sideLabel(line.side)}, ${formatCents(line.amountCents)}) stimmt.`,
      expectedIndex,
      actualIndex: hit?.index,
      accountNumber: line.accountNumber,
      points: POINTS_PER_LINE,
      maxPoints: POINTS_PER_LINE,
    })
  })
}

function isFullSideSwap(
  actual: readonly BookingLine[],
  expected: readonly BookingLine[],
): boolean {
  if (actual.length !== expected.length || actual.length === 0) return false
  const flipped = actual.map((line) => ({
    ...line,
    side: oppositeSide(line.side),
  }))
  return sameBookingLineSet(flipped, expected)
}

function collectUniquePairs(
  actualSlots: Slot[],
  expectedSlots: Slot[],
  context: DiagnosisContext,
): PairCandidate[] {
  const raw: PairCandidate[] = []

  for (const a of actualSlots) {
    if (a.used) continue
    for (const e of expectedSlots) {
      if (e.used) continue
      const kind = classifyDiff(a.line, e.line, context)
      if (!kind) continue
      raw.push({
        actualIndex: a.index,
        expectedIndex: e.index,
        kind,
        priority: PAIR_PRIORITY[kind],
      })
    }
  }

  // Keep only edges that are unique on both ends for that kind bucket,
  // then greedily accept by priority without conflicts.
  raw.sort((left, right) => left.priority - right.priority || left.actualIndex - right.actualIndex)

  const accepted: PairCandidate[] = []
  const usedActual = new Set<number>()
  const usedExpected = new Set<number>()

  for (const candidate of raw) {
    if (usedActual.has(candidate.actualIndex) || usedExpected.has(candidate.expectedIndex)) {
      continue
    }
    // Uniqueness: this actual has exactly one unmatched expected for this kind,
    // and this expected has exactly one unmatched actual for this kind among remaining.
    const actualPeers = raw.filter(
      (item) =>
        item.actualIndex === candidate.actualIndex &&
        item.kind === candidate.kind &&
        !usedExpected.has(item.expectedIndex),
    )
    const expectedPeers = raw.filter(
      (item) =>
        item.expectedIndex === candidate.expectedIndex &&
        item.kind === candidate.kind &&
        !usedActual.has(item.actualIndex),
    )
    if (actualPeers.length !== 1 || expectedPeers.length !== 1) continue
    accepted.push(candidate)
    usedActual.add(candidate.actualIndex)
    usedExpected.add(candidate.expectedIndex)
  }

  return accepted
}

function classifyDiff(
  actual: BookingLine,
  expected: BookingLine,
  context: DiagnosisContext,
): PairKind | null {
  const sameAccount = actual.accountNumber === expected.accountNumber
  const sameSide = actual.side === expected.side
  const sameAmount = actual.amountCents === expected.amountCents

  if (sameAccount && sameAmount && !sameSide) return 'side_swap'
  if (sameAccount && sameSide && !sameAmount) {
    return refineAmountDiff(actual, expected, context)
  }
  if (!sameAccount && sameSide && sameAmount) {
    // Only diagnose wrong account when both numbers are from the known key set
    // or the student’s line account is at least a real chart number already validated.
    // Never invent a “should have been” account outside the expected key.
    return 'wrong_account'
  }
  return null
}

function refineAmountDiff(
  actual: BookingLine,
  expected: BookingLine,
  context: DiagnosisContext,
): PairKind {
  const { netCents, vatRate } = context
  const tax = vatRate > 0 ? calculateTaxCents(netCents, vatRate) : 0
  const gross = netCents + tax

  if (
    isTaxLineAccount(expected.accountNumber) &&
    vatRate === 19 &&
    actual.amountCents === calculateTaxCents(netCents, 7) &&
    expected.amountCents === tax
  ) {
    return 'wrong_vat_rate'
  }

  // Net on a line that should be gross, or gross where net is expected.
  if (
    (expected.amountCents === gross && actual.amountCents === netCents) ||
    (expected.amountCents === netCents && actual.amountCents === gross && vatRate > 0)
  ) {
    return 'net_gross_mixup'
  }

  return 'wrong_amount'
}

function buildPairFinding(
  actual: Slot,
  expected: Slot,
  kind: PairKind,
  context: DiagnosisContext,
): DiagnosisFinding {
  const a = actual.line
  const e = expected.line
  const points = kind === 'match' ? POINTS_PER_LINE : PARTIAL_POINTS

  switch (kind) {
    case 'match':
      return finding({
        kind: 'match',
        message: `Zeile ${a.accountNumber} stimmt.`,
        actualIndex: actual.index,
        expectedIndex: expected.index,
        accountNumber: a.accountNumber,
        points: POINTS_PER_LINE,
        maxPoints: POINTS_PER_LINE,
      })
    case 'side_swap':
      return finding({
        kind: 'side_swap',
        message: `Konto ${a.accountNumber}: Soll/Haben vertauscht (ist ${sideLabel(a.side)}, erwartet ${sideLabel(e.side)}).`,
        actualIndex: actual.index,
        expectedIndex: expected.index,
        accountNumber: a.accountNumber,
        points,
        maxPoints: POINTS_PER_LINE,
      })
    case 'wrong_account':
      return finding({
        kind: 'wrong_account',
        message: `Falsches Konto: ${a.accountNumber} statt ${e.accountNumber} (${sideLabel(e.side)}, ${formatCents(e.amountCents)}).`,
        actualIndex: actual.index,
        expectedIndex: expected.index,
        accountNumber: e.accountNumber,
        points,
        maxPoints: POINTS_PER_LINE,
      })
    case 'wrong_vat_rate':
      return finding({
        kind: 'wrong_vat_rate',
        message: `USt-Betrag auf ${e.accountNumber} passt zu 7 %, erwartet sind ${context.vatRate} % (${formatCents(e.amountCents)}).`,
        actualIndex: actual.index,
        expectedIndex: expected.index,
        accountNumber: e.accountNumber,
        points,
        maxPoints: POINTS_PER_LINE,
      })
    case 'net_gross_mixup':
      return finding({
        kind: 'net_gross_mixup',
        message: `Konto ${a.accountNumber}: Netto/Brutto vertauscht (ist ${formatCents(a.amountCents)}, erwartet ${formatCents(e.amountCents)}).`,
        actualIndex: actual.index,
        expectedIndex: expected.index,
        accountNumber: a.accountNumber,
        points,
        maxPoints: POINTS_PER_LINE,
      })
    case 'wrong_amount':
      return finding({
        kind: 'wrong_amount',
        message: `Konto ${a.accountNumber}: Betrag weicht ab (ist ${formatCents(a.amountCents)}, erwartet ${formatCents(e.amountCents)}).`,
        actualIndex: actual.index,
        expectedIndex: expected.index,
        accountNumber: a.accountNumber,
        points,
        maxPoints: POINTS_PER_LINE,
      })
  }
}

function finding(
  partial: Omit<DiagnosisFinding, 'confidence'> & { kind: DiagnosisKind },
): DiagnosisFinding {
  return { confidence: 'high', ...partial }
}

function sideLabel(side: CanonicalBookingSide): string {
  return side === 'soll' ? 'Soll' : 'Haben'
}

function oppositeSide(side: CanonicalBookingSide): CanonicalBookingSide {
  return side === 'soll' ? 'haben' : 'soll'
}

function partialSummary(score: number, maxPoints: number): string {
  if (score <= 0) {
    return `Keine Teilpunkte (${score}/${maxPoints}). Siehe Diagnose.`
  }
  return `Teilrichtig (${score}/${maxPoints}). Siehe Diagnose.`
}

/** Human-readable labels for UI badges. */
export function diagnosisKindLabel(kind: DiagnosisKind): string {
  switch (kind) {
    case 'match':
      return 'Stimmt'
    case 'side_swap':
      return 'Soll/Haben'
    case 'wrong_account':
      return 'Konto'
    case 'wrong_amount':
      return 'Betrag'
    case 'missing_line':
      return 'Fehlende Zeile'
    case 'extra_line':
      return 'Zusätzliche Zeile'
    case 'missing_vat':
      return 'USt fehlt'
    case 'wrong_vat_rate':
      return 'USt-Satz'
    case 'net_gross_mixup':
      return 'Netto/Brutto'
    case 'unclear':
      return 'Unklar'
  }
}
