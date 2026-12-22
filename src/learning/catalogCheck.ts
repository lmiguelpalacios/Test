import {
  defaultNumericDecimals,
  defaultNumericTolerance,
  type ExpectedChoice,
  type ExpectedNumeric,
} from './catalog/types'
import { checkResult, type PracticeCheckResult } from './practiceCheck'
import {
  formatDecimalDe,
  parseDecimalInput,
  roundHalfUp,
  withinTolerance,
} from './practiceNumbers'

export function evaluateExpectedNumeric(
  expected: ExpectedNumeric,
  rawInput: string,
  explanation?: string,
): PracticeCheckResult {
  const decimals = defaultNumericDecimals(expected)
  const tolerance = defaultNumericTolerance(expected)
  const hint = `Gib die Zahl mit Einheit ${expected.unit} ein. Komma oder Punkt sind erlaubt. Prüfe Rechnung und Rundung.`
  const safeSteps = [
    `Einheit: ${expected.unit}.`,
    `Runde kaufmännisch und beachte die zulässige Toleranz.`,
  ]

  const parsed = parseDecimalInput(rawInput)
  if (parsed === null) {
    return checkResult(
      false,
      'Bitte eine gültige Zahl eingeben (Komma oder Punkt).',
      '',
      safeSteps,
      hint,
    )
  }

  const roundedActual = roundHalfUp(parsed, decimals)
  const roundedExpected = roundHalfUp(expected.value, decimals)
  const ok = withinTolerance(roundedActual, roundedExpected, tolerance)

  if (!ok) {
    return checkResult(
      false,
      'Noch nicht richtig. Prüfe Rechnung und Rundung erneut.',
      '',
      safeSteps,
      hint,
    )
  }

  return checkResult(
    true,
    `Richtig. ${formatDecimalDe(roundedExpected, decimals)} ${expected.unit}.`,
    explanation ?? '',
    [
      `Erwarteter Wert: ${formatDecimalDe(roundedExpected, decimals)} ${expected.unit}.`,
      `Toleranz: ±${formatDecimalDe(tolerance, Math.max(decimals, 2))} ${expected.unit}.`,
    ],
    hint,
  )
}

export function evaluateExpectedChoice(
  expected: ExpectedChoice,
  selectedOptionId: string,
  explanation?: string,
): PracticeCheckResult {
  const correct = expected.options.find((option) => option.id === expected.correctOptionId)
  const hint = 'Wähle die passende Aussage. Die ausführliche Erklärung erscheint nach der richtigen Antwort.'
  const safeSteps = ['Vergleiche die Optionen mit der Regel aus dem Lernstoff.']

  if (!selectedOptionId.trim()) {
    return checkResult(false, 'Bitte eine Antwortoption wählen.', '', safeSteps, hint)
  }

  const ok = selectedOptionId === expected.correctOptionId
  if (!ok) {
    return checkResult(
      false,
      'Die gewählte Antwort ist nicht korrekt.',
      '',
      safeSteps,
      hint,
    )
  }

  return checkResult(
    true,
    'Richtig.',
    explanation ?? '',
    correct ? [`Richtige Antwort: ${correct.label}`] : safeSteps,
    hint,
  )
}
