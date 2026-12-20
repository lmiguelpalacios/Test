import type { BookingLine, CanonicalBookingSide } from '../../accounting/booking'
import { formatCents } from '../../accounting/money'
import { isTaxLineAccount } from '../../accounting/vat'
import { VAT_BOOKING_OMITTED_NOTE } from '../generator/types'
import type {
  DiagnosisContext,
  DiagnosisFinding,
  DiagnosisKind,
} from '../diagnosis'
import type {
  BuildHintsInput,
  HintLevel,
  HintSolution,
  HintSolutionLine,
  HintStep,
  ProgressiveHints,
} from './types'

/** Kinds that drive coaching; matches and pure extras are secondary. */
const FOCUS_PRIORITY: DiagnosisKind[] = [
  'side_swap',
  'wrong_account',
  'wrong_amount',
  'wrong_vat_rate',
  'net_gross_mixup',
  'missing_vat',
  'missing_line',
  'extra_line',
  'unclear',
]

/**
 * Build three progressive hint levels from a diagnosis + expected key.
 * Level 1 must never contain expected account numbers, amounts, or Soll/Haben
 * of the solution — those appear only from level 2 (accounts/sides) or 3 (full).
 */
export function buildProgressiveHints(input: BuildHintsInput): ProgressiveHints {
  const { diagnosis, expected, context, exerciseTitle } = input
  const focus = pickFocusFindings(diagnosis.findings)
  const focusKinds = [...new Set(focus.map((item) => item.kind))]
  const ambiguous = diagnosis.findings.some((item) => item.kind === 'unclear')

  const level1 = buildLevel1(focusKinds, expected)
  const level2 = buildLevel2(focus, expected, context, ambiguous)
  const solution = buildSolution(expected, context, exerciseTitle)
  const level3: HintStep & { solution: HintSolution } = {
    level: 3,
    title: 'Vollständige Lösung',
    body: solution.summary,
    bullets: [],
    solution,
  }

  return {
    focusKinds,
    levels: {
      1: level1,
      2: level2,
      3: level3,
    },
  }
}

/** Return only the step for the requested reveal depth. */
export function getHintStep(
  hints: ProgressiveHints,
  level: HintLevel,
): HintStep | (HintStep & { solution: HintSolution }) {
  return hints.levels[level]
}

/**
 * True when `text` leaks solution details that belong only to level 3
 * (and partly level 2). Used by tests and as a runtime guard for level 1.
 */
export function textLeaksSolutionKey(
  text: string,
  expected: readonly BookingLine[],
): boolean {
  const haystack = text.toLowerCase()
  for (const line of expected) {
    if (haystack.includes(line.accountNumber.toLowerCase())) return true
    const formatted = formatCents(line.amountCents).toLowerCase()
    if (formatted && haystack.includes(formatted)) return true
    // Raw euro amount without currency (e.g. "100,00")
    const raw = formatAmountToken(line.amountCents)
    if (raw && haystack.includes(raw)) return true
  }
  // Soll/Haben naming the solution side is a leak at level 1.
  if (/\b(soll|haben)\b/i.test(text)) return true
  return false
}

function pickFocusFindings(
  findings: readonly DiagnosisFinding[],
): DiagnosisFinding[] {
  const actionable = findings.filter((item) => item.kind !== 'match')
  if (actionable.length === 0) return []
  const ranked = [...actionable].sort(
    (a, b) => FOCUS_PRIORITY.indexOf(a.kind) - FOCUS_PRIORITY.indexOf(b.kind),
  )
  return ranked
}

function buildLevel1(
  focusKinds: string[],
  expected: readonly BookingLine[],
): HintStep {
  const bullets = focusKinds.map((kind) =>
    level1Bullet(kind as DiagnosisKind, expected),
  )
  const unique = [...new Set(bullets)]
  return {
    level: 1,
    title: 'Kleiner Hinweis',
    body:
      unique.length > 0
        ? 'Schau noch einmal auf die Buchung — ohne die Lösung zu öffnen.'
        : 'Die Buchung ist bereits vollständig richtig.',
    bullets: unique,
  }
}

function level1Bullet(
  kind: DiagnosisKind,
  expected: readonly BookingLine[],
): string {
  switch (kind) {
    case 'side_swap':
      return 'Prüfe die Seiten der Zeilen: eine Seite könnte vertauscht sein.'
    case 'wrong_account':
      return 'Mindestens ein Konto passt nicht zum Geschäftsvorfall.'
    case 'wrong_amount':
      return 'Mindestens ein Betrag weicht ab — rechne Netto und Steuer noch einmal nach.'
    case 'missing_line':
      return 'Es fehlt noch mindestens eine Buchungszeile.'
    case 'extra_line':
      return 'Es gibt mindestens eine Zeile zu viel.'
    case 'missing_vat': {
      const tax = expectedTaxAccount(expected)
      const lineNoun = taxLineNoun(tax)
      return `Die ${lineNoun} fehlt oder ist unvollständig.`
    }
    case 'wrong_vat_rate':
      return 'Der Steuersatz der Steuerzeile stimmt nicht zum Fall.'
    case 'net_gross_mixup':
      return 'Netto und Brutto könnten vertauscht worden sein.'
    case 'unclear':
      return 'Vergleiche Konto, Seite und Betrag strukturell mit dem Vorgang.'
    case 'match':
      return 'Ein Teil der Zeilen stimmt bereits.'
  }
}

function buildLevel2(
  focus: DiagnosisFinding[],
  expected: readonly BookingLine[],
  context: DiagnosisContext,
  ambiguous: boolean,
): HintStep {
  const bullets = ambiguous
    ? [
        'Baue die Buchung Zeile für Zeile neu auf und prüfe Konto, Soll/Haben und Betrag selbst.',
      ]
    : focus.map((item) => level2Bullet(item, expected, context))
  const structure = structureHint(expected, context)
  return {
    level: 2,
    title: 'Konkrete Hilfe',
    body: structure,
    bullets: [...new Set(bullets.filter(Boolean))],
  }
}

function structureHint(
  expected: readonly BookingLine[],
  context: DiagnosisContext,
): string {
  const count = expected.length
  const taxAccount = expectedTaxAccount(expected)
  const vatNote = taxAccount
    ? context.vatRate > 0
      ? ` Eine Zeile gehört zur ${taxAccountNoun(taxAccount)} (${context.vatRate} %).`
      : ` Eine Zeile gehört zur ${taxAccountNoun(taxAccount)}.`
    : ` ${VAT_BOOKING_OMITTED_NOTE}`
  return `Die Musterlösung hat ${count} Zeile${count === 1 ? '' : 'n'}.${vatNote} Nutze nur Konten aus dem Aufgabenhinweis.`
}

function level2Bullet(
  item: DiagnosisFinding,
  expected: readonly BookingLine[],
  context: DiagnosisContext,
): string {
  switch (item.kind) {
    case 'side_swap':
      if (item.accountNumber) {
        return `Konto ${item.accountNumber}: Soll und Haben sind vertauscht — tausche die Seiten.`
      }
      return 'Soll und Haben sind in den Zeilen vertauscht — tausche die Seiten.'
    case 'wrong_account': {
      const target = item.accountNumber
      if (target) {
        return `Falsches Konto gewählt — korrekt ist Konto ${target} (Betrag und Seite noch selbst prüfen).`
      }
      return 'Falsches Konto gewählt — vergleiche mit den relevanten Konten der Aufgabe.'
    }
    case 'wrong_amount':
      if (item.accountNumber) {
        return `Konto ${item.accountNumber}: der Betrag stimmt nicht — rechne aus Netto${
          context.vatRate > 0 ? ` und ${context.vatRate} % USt` : ''
        } neu.`
      }
      return 'Ein Betrag weicht ab — rechne Netto und ggf. USt neu.'
    case 'missing_line': {
      const target = item.accountNumber ?? expectedAccountForFinding(item, expected)
      if (target) {
        return `Es fehlt eine Zeile auf Konto ${target}.`
      }
      return 'Es fehlt noch eine Buchungszeile.'
    }
    case 'extra_line':
      if (item.accountNumber) {
        return `Zusätzliche Zeile auf Konto ${item.accountNumber} entfernen.`
      }
      return 'Eine überzählige Zeile entfernen.'
    case 'missing_vat': {
      const taxAccount =
        item.accountNumber ?? expectedTaxAccount(expected)
      if (taxAccount) {
        return `${capitalize(taxLineNoun(taxAccount))} fehlt — buche Konto ${taxAccount} mit dem Steuerbetrag.`
      }
      return 'Die Steuerzeile fehlt noch.'
    }
    case 'wrong_vat_rate':
      return `Der USt-Betrag passt nicht zu ${context.vatRate} % — Satz und Betrag prüfen.`
    case 'net_gross_mixup':
      if (item.accountNumber) {
        return `Konto ${item.accountNumber}: Netto und Brutto vertauscht — Gegenkonto mit Brutto (Netto + USt) buchen.`
      }
      return 'Netto und Brutto sind vertauscht — Gegenkonto mit Brutto buchen.'
    case 'unclear':
      return 'Keine eindeutige Zuordnung — baue die Buchung Zeile für Zeile neu auf.'
    case 'match':
      return ''
  }
}

function expectedAccountForFinding(
  item: DiagnosisFinding,
  expected: readonly BookingLine[],
): string | undefined {
  if (item.expectedIndex == null) return undefined
  return expected[item.expectedIndex]?.accountNumber
}

function buildSolution(
  expected: readonly BookingLine[],
  context: DiagnosisContext,
  exerciseTitle?: string,
): HintSolution {
  const lines: HintSolutionLine[] = expected.map((line) => ({
    accountNumber: line.accountNumber,
    side: line.side,
    amountCents: line.amountCents,
    explanation: explainLine(line, expected, context),
  }))

  const titleBit = exerciseTitle ? `„${exerciseTitle}“: ` : ''
  const summary = `${titleBit}Vollständige Musterlösung mit ${lines.length} Zeile${
    lines.length === 1 ? '' : 'n'
  } — Konto, Soll/Haben und Betrag.`

  return { lines, summary }
}

function explainLine(
  line: BookingLine,
  expected: readonly BookingLine[],
  context: DiagnosisContext,
): string {
  const side = sideLabel(line.side)
  const amount = formatCents(line.amountCents)

  if (isTaxLineAccount(line.accountNumber)) {
    const rate = context.vatRate > 0 ? ` (${context.vatRate} %)` : ''
    return `${side} ${amount} auf Konto ${line.accountNumber}: ${taxLineNoun(line.accountNumber)}${rate}.`
  }

  const peers = expected.filter((item) => item !== line)
  const opposite = peers.find((item) => item.side !== line.side)
  if (context.vatRate > 0 && line.amountCents === context.netCents) {
    return `${side} ${amount} auf Konto ${line.accountNumber}: Nettobetrag der Aufgabe.`
  }
  if (
    context.vatRate > 0 &&
    opposite &&
    !isTaxLineAccount(line.accountNumber) &&
    line.amountCents > context.netCents
  ) {
    return `${side} ${amount} auf Konto ${line.accountNumber}: Brutto (Netto + USt).`
  }
  if (opposite) {
    return `${side} ${amount} auf Konto ${line.accountNumber}: Gegenbuchung zu ${opposite.accountNumber}.`
  }
  return `${side} ${amount} auf Konto ${line.accountNumber}.`
}

/** 260 = Vorsteuer (Einkauf/Aufwand), 480 = Umsatzsteuer (Verkauf). */
function taxAccountNoun(accountNumber: string): string {
  if (accountNumber === '260') return 'Vorsteuer'
  if (accountNumber === '480') return 'Umsatzsteuer'
  return 'Steuer'
}

function taxLineNoun(accountNumber: string | undefined): string {
  if (!accountNumber) return 'Steuerzeile'
  if (accountNumber === '260') return 'Vorsteuerzeile'
  if (accountNumber === '480') return 'Umsatzsteuerzeile'
  return 'Steuerzeile'
}

function expectedTaxAccount(
  expected: readonly BookingLine[],
): string | undefined {
  return expected.find((line) => isTaxLineAccount(line.accountNumber))
    ?.accountNumber
}

function capitalize(value: string): string {
  return value.length === 0 ? value : value[0]!.toUpperCase() + value.slice(1)
}

function sideLabel(side: CanonicalBookingSide): string {
  return side === 'soll' ? 'Soll' : 'Haben'
}

function formatAmountToken(cents: number): string {
  const euros = (cents / 100).toFixed(2).replace('.', ',')
  return euros
}

/** Collect plain text from a hint step for leak checks. */
export function hintStepPlainText(step: HintStep): string {
  return [step.title, step.body, ...step.bullets].join('\n')
}
