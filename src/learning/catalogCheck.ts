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
  const hint = `Gib die Zahl mit Einheit ${expected.unit} ein. Komma oder Punkt sind erlaubt.`
  const steps = [
    `Erwarteter Wert: ${formatDecimalDe(expected.value, decimals)} ${expected.unit}.`,
    `Toleranz: ±${formatDecimalDe(tolerance, Math.max(decimals, 2))} ${expected.unit}.`,
  ]

  const parsed = parseDecimalInput(rawInput)
  if (parsed === null) {
    return checkResult(
      false,
      'Bitte eine gültige Zahl eingeben (Komma oder Punkt).',
      explanation ?? '',
      steps,
      hint,
    )
  }

  const roundedActual = roundHalfUp(parsed, decimals)
  const roundedExpected = roundHalfUp(expected.value, decimals)
  const ok = withinTolerance(roundedActual, roundedExpected, tolerance)

  return checkResult(
    ok,
    ok
      ? `Richtig. ${formatDecimalDe(roundedExpected, decimals)} ${expected.unit}.`
      : `Noch nicht richtig. Prüfe Rechnung und Rundung (Toleranz ±${formatDecimalDe(tolerance, Math.max(decimals, 2))} ${expected.unit}).`,
    explanation ?? '',
    steps,
    hint,
  )
}

export function evaluateExpectedChoice(
  expected: ExpectedChoice,
  selectedOptionId: string,
  explanation?: string,
): PracticeCheckResult {
  const correct = expected.options.find((option) => option.id === expected.correctOptionId)
  const hint = 'Wähle die passende Aussage und prüfe danach die Erklärung.'
  const steps = correct
    ? [`Richtige Antwort: ${correct.label}`]
    : ['Die hinterlegte Lösung ist unvollständig.']

  if (!selectedOptionId.trim()) {
    return checkResult(false, 'Bitte eine Antwortoption wählen.', explanation ?? '', steps, hint)
  }

  const ok = selectedOptionId === expected.correctOptionId
  return checkResult(
    ok,
    ok ? 'Richtig.' : 'Die gewählte Antwort ist nicht korrekt.',
    explanation ?? '',
    steps,
    hint,
  )
}
