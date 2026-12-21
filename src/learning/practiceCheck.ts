export interface PracticeCheckResult {
  ok: boolean
  feedback: string
  explanation: string
  steps: string[]
}

export function checkResult(
  ok: boolean,
  feedback: string,
  explanation: string,
  steps: string[],
): PracticeCheckResult {
  return { ok, feedback, explanation, steps }
}
