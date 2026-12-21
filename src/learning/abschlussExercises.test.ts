import { describe, expect, it } from 'vitest'
import { chartOfAccounts } from '../data/chart-of-accounts'
import {
  ABSCHLUSS_EXERCISES,
  abschlussHint,
  classifySums,
  closeAccountsAreBalanced,
  emptyAbschlussAnswer,
  evaluateAbschlussExercise,
  getAbschlussExercise,
  guvResult,
  unknownAbschlussAccounts,
  type AbschlussAnswer,
  type CloseAccountsExercise,
  type GuvExercise,
} from './abschlussExercises'

function correctAnswer(task: (typeof ABSCHLUSS_EXERCISES)[number]): AbschlussAnswer {
  if (task.kind === 'close_accounts') {
    return { kind: 'close_accounts', lines: task.expectedLines }
  }
  if (task.kind === 'guv') {
    return {
      kind: 'guv',
      assignments: Object.fromEntries(
        task.positions.map((item) => [item.accountNumber, item.group]),
      ),
      ertragCents: task.expectedErtragCents,
      aufwandCents: task.expectedAufwandCents,
      resultCents: task.expectedResultCents,
      resultKind: task.expectedResultKind,
      closingSoll: task.closing.soll,
      closingHaben: task.closing.haben,
    }
  }
  if (task.kind === 'classify') {
    return {
      kind: 'classify',
      assignments: Object.fromEntries(task.positions.map((item) => [item.id, item.bucket])),
    }
  }
  if (task.kind === 'equation') {
    return {
      kind: 'equation',
      missingCents: task.expectedMissingCents,
      aktivaCents: task.expectedSumCents,
      passivaCents: task.expectedSumCents,
    }
  }
  return {
    kind: 'change',
    answers: Object.fromEntries(task.cases.map((item) => [item.id, item.expected])),
  }
}

describe('Abschluss-Übungskatalog', () => {
  it('bietet mindestens acht vielfältige Aufgaben von leicht bis schwer', () => {
    expect(ABSCHLUSS_EXERCISES.length).toBeGreaterThanOrEqual(10)
    expect(new Set(ABSCHLUSS_EXERCISES.map((task) => task.id)).size).toBe(
      ABSCHLUSS_EXERCISES.length,
    )
    expect(ABSCHLUSS_EXERCISES.some((task) => task.difficulty === 'leicht')).toBe(true)
    expect(ABSCHLUSS_EXERCISES.some((task) => task.difficulty === 'schwer')).toBe(true)
    expect(ABSCHLUSS_EXERCISES.some((task) => task.topic === 'kontenabschluss')).toBe(true)
    expect(ABSCHLUSS_EXERCISES.some((task) => task.topic === 'guv')).toBe(true)
    expect(ABSCHLUSS_EXERCISES.some((task) => task.topic === 'bilanz')).toBe(true)
  })

  it('nutzt nur Schulkonten und hält Soll gleich Haben', () => {
    const known = new Set(chartOfAccounts.map((account) => account.number))
    for (const task of ABSCHLUSS_EXERCISES) {
      expect(unknownAbschlussAccounts(task), task.id).toEqual([])
      expect(task.prompt.length).toBeGreaterThan(40)
      expect(task.explanation.length).toBeGreaterThan(40)
      expect(task.steps.length).toBeGreaterThanOrEqual(3)
      expect(task.prompt).not.toMatch(/TODO|FIXME|placeholder|lorem/i)
      if (task.kind === 'close_accounts') {
        expect(closeAccountsAreBalanced(task), task.id).toBe(true)
        for (const line of task.expectedLines) {
          expect(known.has(line.accountNumber), `${task.id} ${line.accountNumber}`).toBe(true)
        }
      }
    }
  })

  it('schließt Aktivkonten an 801 und Passivkonten über 801', () => {
    const bank = getAbschlussExercise('ab-01') as CloseAccountsExercise
    expect(bank.expectedLines).toEqual([
      { accountNumber: '801', side: 'soll', amountCents: 1_840_000 },
      { accountNumber: '280', side: 'haben', amountCents: 1_840_000 },
    ])
    const payable = getAbschlussExercise('ab-02') as CloseAccountsExercise
    expect(payable.expectedLines[0]).toEqual({
      accountNumber: '44',
      side: 'soll',
      amountCents: 625_000,
    })
  })

  it('rechnet GuV-Gewinn und GuV-Verlust nach und schließt 802 an 300 bzw. 300 an 802', () => {
    const gewinn = getAbschlussExercise('ab-06') as GuvExercise
    expect(guvResult(gewinn)).toEqual({
      ertrag: 2_050_000,
      aufwand: 400_000,
      result: 1_650_000,
      kind: 'gewinn',
    })
    expect(gewinn.closing).toEqual({ soll: '802', haben: '300', amountCents: 1_650_000 })

    const verlust = getAbschlussExercise('ab-07') as GuvExercise
    expect(guvResult(verlust)).toEqual({
      ertrag: 800_000,
      aufwand: 900_000,
      result: 100_000,
      kind: 'verlust',
    })
    expect(verlust.closing).toEqual({ soll: '300', haben: '802', amountCents: 100_000 })
  })

  it('hält die klassifizierte Bilanz im Gleichgewicht', () => {
    const task = getAbschlussExercise('ab-09')
    expect(task?.kind).toBe('classify')
    if (task?.kind !== 'classify') return
    expect(classifySums(task)).toEqual({ aktiva: 2_150_000, passiva: 2_150_000 })
  })

  it('bewertet jede Musterlösung als richtig und leere Antworten als falsch', () => {
    for (const task of ABSCHLUSS_EXERCISES) {
      const ok = evaluateAbschlussExercise(task, correctAnswer(task))
      expect(ok.ok, task.id).toBe(true)
      expect(ok.explanation).toBe(task.explanation)
      expect(ok.steps.length).toBeGreaterThan(0)

      const empty = evaluateAbschlussExercise(task, emptyAbschlussAnswer(task))
      expect(empty.ok, `${task.id} empty`).toBe(false)
      expect(empty.feedback.length).toBeGreaterThan(10)
    }
  })

  it('lehnt vertauschte Gewinn- und Verlustabschlüsse ab', () => {
    const gewinn = getAbschlussExercise('ab-06') as GuvExercise
    const wrong = correctAnswer(gewinn)
    if (wrong.kind !== 'guv') throw new Error('guv')
    const result = evaluateAbschlussExercise(gewinn, {
      ...wrong,
      closingSoll: '300',
      closingHaben: '802',
    })
    expect(result.ok).toBe(false)
    expect(result.feedback.length).toBeGreaterThan(10)
  })

  it('verrät bei falscher Antwort keine Abschlusskonten oder fertigen Buchungssätze', () => {
    // Closing accounts + finished booking patterns (e.g. „801 an 280“, „802 an 300“).
    const spoiler = /\b(800|801|802)\b|\b\d+\s+an\s+\d+\b|\ban\s+300\b|\b300\s+an\b/i
    const byKind = {
      close_accounts: getAbschlussExercise('ab-01') as CloseAccountsExercise,
      guv: getAbschlussExercise('ab-06') as GuvExercise,
      classify: getAbschlussExercise('ab-09')!,
      equation: getAbschlussExercise('ab-10')!,
      change: getAbschlussExercise('ab-11')!,
    }

    for (const [kind, task] of Object.entries(byKind)) {
      expect(task.kind, kind).toBe(kind)
      const wrong = evaluateAbschlussExercise(task, emptyAbschlussAnswer(task))
      expect(wrong.ok, task.id).toBe(false)
      expect(wrong.feedback, `${task.id} feedback`).not.toMatch(spoiler)
      expect(wrong.hint ?? '', `${task.id} hint`).not.toMatch(spoiler)
      expect(abschlussHint(task), `${task.id} abschlussHint`).not.toMatch(spoiler)
    }

    const closeWrong = evaluateAbschlussExercise(byKind.close_accounts, {
      kind: 'close_accounts',
      lines: [
        { accountNumber: '280', amountCents: 1_840_000, side: 'soll' },
        { accountNumber: '801', amountCents: 1_840_000, side: 'haben' },
      ],
    })
    expect(closeWrong.ok).toBe(false)
    expect(closeWrong.feedback).not.toMatch(spoiler)
    expect(closeWrong.hint ?? '').not.toMatch(spoiler)
    // Full solution remains available for explicit reveal / correct answer.
    expect(closeWrong.explanation).toMatch(/801 an 280/)

    const guvWrongClose = evaluateAbschlussExercise(byKind.guv, {
      ...correctAnswer(byKind.guv),
      kind: 'guv',
      closingSoll: '300',
      closingHaben: '802',
    } as Extract<AbschlussAnswer, { kind: 'guv' }>)
    expect(guvWrongClose.ok).toBe(false)
    expect(guvWrongClose.feedback).not.toMatch(spoiler)
    expect(guvWrongClose.hint ?? '').not.toMatch(spoiler)
  })
})
