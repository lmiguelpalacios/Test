export interface PracticeCheckResult {
  ok: boolean
  feedback: string
  /** Full solution text — only show after a correct answer or explicit reveal. */
  explanation: string
  steps: string[]
  /** Non-spoiling German hint shown while the task is still unsolved. */
  hint?: string
}

export function checkResult(
  ok: boolean,
  feedback: string,
  explanation: string,
  steps: string[],
  hint?: string,
): PracticeCheckResult {
  return { ok, feedback, explanation, steps, hint }
}
