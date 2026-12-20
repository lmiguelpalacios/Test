import type { DiagnosisKind } from '../diagnosis'
import type { GeneratorTemplateId, GeneratorVatCase } from '../generator'
import { GENERATOR_TEMPLATES, GENERATOR_VAT_LABELS } from '../generator'
import {
  SKILL_LABELS,
  TEMPLATE_SKILL_PROFILES,
  getTemplateProfile,
  resolveSupportedVatCase,
  skillsForTemplateCase,
  skillsFromDiagnosisKinds,
} from './skillMap'
import type {
  AdaptiveAttempt,
  AdaptiveRecommendation,
  AdaptiveSession,
  AdaptiveSkill,
  RecommendInput,
  RecommendResult,
} from './types'

const DEFAULT_LIMIT = 3

type Candidate = {
  templateId: GeneratorTemplateId
  vatCase: GeneratorVatCase
  skills: AdaptiveSkill[]
  label: string
}

/**
 * Build explainable next-task recommendations from session progress + diagnosis.
 * Only proposes existing generator templates — never invents accounts or keys.
 */
export function recommendNextTasks(input: RecommendInput): RecommendResult {
  const limit = Math.max(1, input.limit ?? DEFAULT_LIMIT)
  const session = input.session
  const weaknessScores = scoreWeaknesses(session, input)

  const topWeaknesses = Object.entries(weaknessScores)
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([skill]) => skill as AdaptiveSkill)
    .slice(0, 4)

  const candidates = buildCandidates()
  const scored = candidates
    .map((candidate) =>
      scoreCandidate(candidate, {
        weaknessScores,
        topWeaknesses,
        lastTemplateId: input.lastTemplateId,
        lastVatCase: input.lastVatCase,
        session,
      }),
    )
    .filter((item) => item.priority > 0)
    .sort((a, b) => b.priority - a.priority)

  const picked: AdaptiveRecommendation[] = []
  const seen = new Set<string>()
  for (const item of scored) {
    const key = `${item.templateId}:${item.preferredVatCase}`
    if (seen.has(key)) continue
    // Prefer variety across templates when several options exist.
    const templateSeen = [...seen].some((entry) =>
      entry.startsWith(`${item.templateId}:`),
    )
    if (templateSeen && picked.length + 1 < limit) {
      // Allow same template later if we still need slots; skip for now.
      continue
    }
    seen.add(key)
    picked.push(item)
    if (picked.length >= limit) break
  }

  // Fill remaining slots with untried / least-practiced if scoring was sparse.
  if (picked.length < limit) {
    for (const candidate of candidates) {
      const key = `${candidate.templateId}:${candidate.vatCase}`
      if (seen.has(key)) continue
      const attemptsOn = session.attempts.filter(
        (item) => item.templateId === candidate.templateId,
      ).length
      if (attemptsOn > 0 && picked.length > 0) continue
      seen.add(key)
      picked.push({
        templateId: candidate.templateId,
        preferredVatCase: candidate.vatCase,
        label: formatLabel(candidate),
        reason:
          topWeaknesses.length === 0
            ? 'Noch wenig geübt — eine neue Vorlage aus dem Schulkontenrahmen.'
            : `Ergänzt deinen Fokus (${topWeaknesses
                .slice(0, 2)
                .map((skill) => SKILL_LABELS[skill])
                .join(', ')}).`,
        focusSkills: candidate.skills,
        priority: 1,
      })
      if (picked.length >= limit) break
    }
  }

  const correct = session.attempts.filter((item) => item.correct).length
  return {
    recommendations: picked,
    summary: {
      attempts: session.attempts.length,
      correct,
      wrong: session.attempts.length - correct,
      topWeaknesses,
    },
  }
}

/** Append a checked attempt to the session (immutable). */
export function recordAttempt(
  session: AdaptiveSession,
  attempt: AdaptiveAttempt,
): AdaptiveSession {
  return { attempts: [...session.attempts, attempt] }
}

/** Build an attempt from a Prüfen outcome. */
export function buildAttempt(options: {
  templateId: GeneratorTemplateId
  vatCase: GeneratorVatCase
  correct: boolean
  diagnosisKinds?: DiagnosisKind[]
  relevantAccounts?: readonly string[]
}): AdaptiveAttempt {
  const kinds = options.correct ? [] : (options.diagnosisKinds ?? [])
  const skills = options.correct
    ? skillsForTemplateCase(options.templateId, options.vatCase)
    : skillsFromDiagnosisKinds(kinds, options.relevantAccounts ?? [])
  return {
    templateId: options.templateId,
    vatCase: options.vatCase,
    correct: options.correct,
    diagnosisKinds: kinds,
    skills,
  }
}

export function emptySession(): AdaptiveSession {
  return { attempts: [] }
}

function buildCandidates(): Candidate[] {
  const candidates: Candidate[] = []
  for (const profile of TEMPLATE_SKILL_PROFILES) {
    const template = GENERATOR_TEMPLATES.find((item) => item.id === profile.id)
    if (!template) continue
    for (const vatCase of template.vatCases) {
      candidates.push({
        templateId: profile.id,
        vatCase,
        skills: skillsForTemplateCase(profile.id, vatCase),
        label: profile.label,
      })
    }
  }
  return candidates
}

function scoreWeaknesses(
  session: AdaptiveSession,
  input: RecommendInput,
): Record<AdaptiveSkill, number> {
  const scores = blankSkillScores()

  session.attempts.forEach((attempt, index) => {
    const recency = 1 + index / Math.max(session.attempts.length, 1)
    if (attempt.correct) {
      // Correct practice slightly reduces pressure on those skills.
      for (const skill of attempt.skills) {
        scores[skill] = Math.max(0, scores[skill] - 0.35 * recency)
      }
      return
    }
    for (const skill of attempt.skills) {
      scores[skill] += 1.2 * recency
    }
  })

  // Latest diagnosis is the strongest signal.
  if (input.lastDiagnosis && !input.lastDiagnosis.fullyCorrect) {
    const kinds = input.lastDiagnosis.findings.map((item) => item.kind)
    const accounts = collectAccountsFromFindings(input.lastDiagnosis)
    const lastSkills = skillsFromDiagnosisKinds(kinds, accounts)
    for (const skill of lastSkills) {
      scores[skill] += 2.5
    }
  } else if (input.lastTemplateId && input.lastVatCase) {
    // After a correct solve, nudge toward related but unmastered skills.
    const practiced = skillsForTemplateCase(
      input.lastTemplateId,
      input.lastVatCase,
    )
    for (const skill of Object.keys(scores) as AdaptiveSkill[]) {
      if (!practiced.includes(skill) && scores[skill] > 0) {
        scores[skill] += 0.5
      }
    }
  }

  return scores
}

function collectAccountsFromFindings(
  diagnosis: NonNullable<RecommendInput['lastDiagnosis']>,
): string[] {
  const accounts = new Set<string>()
  for (const finding of diagnosis.findings) {
    if (finding.accountNumber) accounts.add(finding.accountNumber)
  }
  return [...accounts]
}

function scoreCandidate(
  candidate: Candidate,
  ctx: {
    weaknessScores: Record<AdaptiveSkill, number>
    topWeaknesses: AdaptiveSkill[]
    lastTemplateId?: GeneratorTemplateId
    lastVatCase?: GeneratorVatCase
    session: AdaptiveSession
  },
): AdaptiveRecommendation {
  let priority = 0
  const matchedSkills: AdaptiveSkill[] = []

  for (const skill of candidate.skills) {
    const weight = ctx.weaknessScores[skill] ?? 0
    if (weight > 0) {
      priority += weight
      matchedSkills.push(skill)
    }
  }

  // After failure on X, prefer a different template that trains the same skills.
  if (
    ctx.lastTemplateId &&
    candidate.templateId === ctx.lastTemplateId &&
    ctx.lastVatCase === candidate.vatCase
  ) {
    priority *= 0.35
  } else if (ctx.lastTemplateId && candidate.templateId === ctx.lastTemplateId) {
    priority *= 0.7
  }

  const sameTemplateAttempts = ctx.session.attempts.filter(
    (item) => item.templateId === candidate.templateId,
  )
  const failedSame = sameTemplateAttempts.filter((item) => !item.correct).length
  const correctSame = sameTemplateAttempts.filter((item) => item.correct).length
  if (failedSame > 0 && correctSame === 0) {
    // Still struggling — keep offering related practice, including same family.
    priority += 0.8
  }
  if (correctSame >= 2 && failedSame === 0) {
    priority *= 0.4
  }
  if (sameTemplateAttempts.length === 0 && matchedSkills.length > 0) {
    priority += 0.6
  }

  // Prefer mit when USt skills dominate weaknesses.
  const vatFocus =
    (ctx.weaknessScores.vat_input ?? 0) + (ctx.weaknessScores.vat_output ?? 0)
  if (vatFocus >= 2 && candidate.vatCase === 'mit') {
    priority += 1
  }
  if (vatFocus < 1 && candidate.vatCase === 'ohne' && matchedSkills.includes('sides')) {
    priority += 0.3
  }

  const reason = buildReason({
    matchedSkills,
    topWeaknesses: ctx.topWeaknesses,
    candidate,
    lastTemplateId: ctx.lastTemplateId,
  })

  return {
    templateId: candidate.templateId,
    preferredVatCase: candidate.vatCase,
    label: formatLabel(candidate),
    reason,
    focusSkills: matchedSkills.length > 0 ? matchedSkills : candidate.skills.slice(0, 2),
    priority,
  }
}

function buildReason(options: {
  matchedSkills: AdaptiveSkill[]
  topWeaknesses: AdaptiveSkill[]
  candidate: Candidate
  lastTemplateId?: GeneratorTemplateId
}): string {
  const focus = (
    options.matchedSkills.length > 0
      ? options.matchedSkills
      : options.topWeaknesses
  ).slice(0, 2)

  const focusText =
    focus.length > 0
      ? focus.map((skill) => SKILL_LABELS[skill]).join(' und ')
      : null

  const sameFamily =
    options.lastTemplateId &&
    options.lastTemplateId !== options.candidate.templateId &&
    sharesFamily(options.lastTemplateId, options.candidate.templateId)

  if (focusText && options.candidate.vatCase === 'mit') {
    const booking = mitVatBookingNoun(options.candidate.skills)
    return sameFamily
      ? `Ähnliche Buchung mit ${booking} — trainiert ${focusText}.`
      : `Nächste Übung mit 19 % ${booking}, weil ${focusText} noch unsicher war.`
  }
  if (focusText) {
    return sameFamily
      ? `Verwandte Vorlage, Umsatzsteuerbuchung nicht berücksichtigt — Fokus ${focusText}.`
      : `Empfohlen wegen deiner Fehler bei ${focusText}.`
  }
  if (options.candidate.vatCase === 'mit') {
    const booking = mitVatBookingNoun(options.candidate.skills)
    return `Fall mit ${booking} aus dem Schulkontenrahmen — ${
      booking === 'Vorsteuerbuchung' ? 'Vorsteuer' : 'Umsatzsteuer'
    } üben.`
  }
  return ohneVatOmittedReason(options.candidate.skills)
}

/** Purchase/expense mit-cases book Vorsteuer 260; sales book Umsatzsteuer 480. */
export function mitVatBookingNoun(
  skills: readonly AdaptiveSkill[],
): 'Vorsteuerbuchung' | 'Umsatzsteuerbuchung' {
  if (skills.includes('vat_input') || skills.includes('expense')) {
    return 'Vorsteuerbuchung'
  }
  return 'Umsatzsteuerbuchung'
}

/**
 * Default reason when the Umsatzsteuerbuchung is omitted.
 * Family comes from the template skill profile — never a tax-exemption claim.
 */
export function ohneVatOmittedReason(skills: readonly AdaptiveSkill[]): string {
  if (skills.includes('revenue')) {
    return 'Erlösbuchung, Umsatzsteuerbuchung nicht berücksichtigt — Soll/Haben und Kontenwahl festigen.'
  }
  if (skills.includes('expense')) {
    return 'Aufwandsbuchung, Umsatzsteuerbuchung nicht berücksichtigt — Soll/Haben und Kontenwahl festigen.'
  }
  return 'Bestandsbuchung, Umsatzsteuerbuchung nicht berücksichtigt — Soll/Haben und Kontenwahl festigen.'
}

function sharesFamily(
  a: GeneratorTemplateId,
  b: GeneratorTemplateId,
): boolean {
  const profileA = getTemplateProfile(a)
  const profileB = getTemplateProfile(b)
  if (!profileA || !profileB) return false
  const setA = new Set(profileA.baseSkills)
  return profileB.baseSkills.some((skill) => setA.has(skill))
}

function formatLabel(candidate: Candidate): string {
  return `${candidate.label} (${GENERATOR_VAT_LABELS[candidate.vatCase]})`
}

function blankSkillScores(): Record<AdaptiveSkill, number> {
  return {
    sides: 0,
    balance_sheet: 0,
    expense: 0,
    revenue: 0,
    vat_input: 0,
    vat_output: 0,
    amounts: 0,
    structure: 0,
  }
}

/**
 * Convert a recommendation into generator options (validated against templates).
 */
export function recommendationToGeneratorOptions(
  recommendation: AdaptiveRecommendation,
): { templateId: GeneratorTemplateId; vatCase: GeneratorVatCase } | null {
  const vatCase = resolveSupportedVatCase(
    recommendation.templateId,
    recommendation.preferredVatCase,
  )
  if (!vatCase) return null
  return { templateId: recommendation.templateId, vatCase }
}
