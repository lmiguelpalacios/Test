import {
  GENERATOR_TEMPLATES,
  getTemplate,
  templatesSupporting,
  type ExerciseTemplate,
} from './templates'
import type {
  GenerateResult,
  GeneratedExercise,
  GeneratorOptions,
  GeneratorVatCase,
} from './types'
import { validateGeneratedExercise } from './validateGenerated'

function defaultRandom(): number {
  return Math.random()
}

function pick<T>(items: readonly T[], random: () => number): T {
  if (items.length === 0) {
    throw new Error('pick: empty list')
  }
  const index = Math.min(items.length - 1, Math.floor(random() * items.length))
  return items[index]!
}

function resolveTemplate(
  options: GeneratorOptions,
  random: () => number,
): { template: ExerciseTemplate; vatCase: GeneratorVatCase } | { error: string } {
  if (options.templateId) {
    const template = getTemplate(options.templateId)
    if (!template) {
      return { error: `Unbekanntes Template: ${options.templateId}` }
    }
    const vatCase =
      options.vatCase && template.vatCases.includes(options.vatCase)
        ? options.vatCase
        : pick(template.vatCases, random)
    if (options.vatCase && !template.vatCases.includes(options.vatCase)) {
      return {
        error: `Template ${template.id} unterstützt nicht den USt-Fall „${options.vatCase}“.`,
      }
    }
    return { template, vatCase }
  }

  if (options.vatCase) {
    const pool = templatesSupporting(options.vatCase)
    if (pool.length === 0) {
      return { error: `Kein Template für USt-Fall „${options.vatCase}“.` }
    }
    return { template: pick(pool, random), vatCase: options.vatCase }
  }

  const template = pick(GENERATOR_TEMPLATES, random)
  const vatCase = pick(template.vatCases, random)
  return { template, vatCase }
}

/**
 * Generate one practice exercise from Schulkontenrahmen templates.
 * Validates with Phase-1 booking rules before returning — never shows invalid keys.
 */
export function generateExercise(options: GeneratorOptions = {}): GenerateResult {
  const random = options.random ?? defaultRandom
  const resolved = resolveTemplate(options, random)
  if ('error' in resolved) {
    return { ok: false, reason: resolved.error, issues: [resolved.error] }
  }

  const { template, vatCase } = resolved
  const netCents = pick(template.netChoicesCents, random)
  const built = template.build({ netCents, vatCase })
  const validation = validateGeneratedExercise(
    built.expectedLines,
    vatCase,
    template.eventKind,
  )

  if (!validation.ok) {
    return {
      ok: false,
      reason: 'Validierung vor Anzeige fehlgeschlagen.',
      issues: validation.issues,
    }
  }

  const exercise: GeneratedExercise = {
    id: `ultra-gen-${template.id}-${vatCase}-${netCents}-${Date.now().toString(36)}`,
    templateId: template.id,
    title: built.title,
    prompt: built.prompt,
    vatMode: vatCase,
    amountKind: built.amountKind,
    eventKind: template.eventKind,
    netCents,
    vatRate: built.vatRate,
    relevantAccounts: built.relevantAccounts,
    expectedLines: built.expectedLines,
    sourceNote: built.sourceNote,
  }

  return { ok: true, exercise }
}

/**
 * Retry generation until validation passes (or attempts exhausted).
 * Useful when RNG picks edge cases; templates are designed to always validate.
 */
export function generateValidatedExercise(
  options: GeneratorOptions = {},
  maxAttempts = 8,
): GenerateResult {
  const issues: string[] = []
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const result = generateExercise(options)
    if (result.ok) return result
    issues.push(...result.issues)
  }
  return {
    ok: false,
    reason: `Kein gültiger Übungsfall nach ${maxAttempts} Versuchen.`,
    issues,
  }
}

export function listGeneratorTemplates(): Array<{
  id: ExerciseTemplate['id']
  vatCases: readonly GeneratorVatCase[]
}> {
  return GENERATOR_TEMPLATES.map((item) => ({
    id: item.id,
    vatCases: item.vatCases,
  }))
}
