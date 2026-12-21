import { chartOfAccounts, getAccountMap } from '../data/chart-of-accounts'
import type { LearningDifficulty } from '../types/learning'
import { EXERCISE_DIFFICULTY_LABELS } from './catalog/types'
import { checkResult, type PracticeCheckResult } from './practiceCheck'
import {
  formatDecimalDe,
  formatEuroFromCents,
  parseDecimalInput,
  ratioPercent,
  roundHalfUp,
  withinTolerance,
} from './practiceNumbers'

/** Safe German difficulty label — never empty for hub/page subtitles. */
export function kennzahlenDifficultyLabel(difficulty: LearningDifficulty): string {
  return EXERCISE_DIFFICULTY_LABELS[difficulty] || 'Mittel'
}

/**
 * Conceptual hint for unsolved Kennzahlen tasks — no formula title, numerator,
 * denominator, or plugged-in percentage (those stay in explanation/steps for reveal).
 */
export function kennzahlenHint(task: KennzahlenExercise): string {
  const conceptual: Record<KennzahlId, string> = {
    eigenkapitalquote:
      'Diese Kennzahl beschreibt, wie stark das Unternehmen aus eigenen Mitteln finanziert ist. Lies die Mini-Bilanz und runde auf eine Nachkommastelle.',
    fremdkapitalquote:
      'Diese Kennzahl beschreibt den Anteil der Fremdfinanzierung. Lies die Passivseite der Mini-Bilanz und runde auf eine Nachkommastelle.',
    verschuldungsgrad:
      'Diese Kennzahl setzt fremde und eigene Finanzierungsmittel ins Verhältnis. Prüfe beide Passivblöcke und runde auf eine Nachkommastelle.',
    deckungsgrad_a:
      'Diese Kennzahl prüft, ob langfristig genutzte Vermögenswerte durch eigene Mittel gedeckt sind. Vergleiche die beiden Größen und runde auf eine Nachkommastelle.',
    deckungsgrad_b:
      'Diese Kennzahl prüft die Anlagendeckung inklusive langfristiger Schulden. Vergleiche Deckungsmittel und langfristig genutzte Vermögenswerte und runde auf eine Nachkommastelle.',
    liquiditaet_1:
      'Diese Kennzahl misst die sofortige Zahlungsfähigkeit. Vergleiche sofort verfügbares Geld mit kurz fälligen Schulden und runde auf eine Nachkommastelle.',
    liquiditaet_2:
      'Diese Kennzahl erweitert die Barliquidität um kurzfristig eingehende Forderungen. Vergleiche Geld plus Forderungen mit kurz fälligen Schulden und runde auf eine Nachkommastelle.',
    liquiditaet_3:
      'Diese Kennzahl setzt die kurzfristig gebundenen Vermögensteile zu den kurz fälligen Schulden. Lies beide Werte und runde auf eine Nachkommastelle.',
    eigenkapitalrentabilitaet:
      'Diese Rentabilitätskennzahl setzt den Periodenerfolg zu den eigenen Mitteln. Nutze GuV und Bilanz und runde auf eine Nachkommastelle.',
    gesamtkapitalrentabilitaet:
      'Diese Rentabilitätskennzahl bezieht den Erfolg auf das gesamte Kapital und berücksichtigt Zinsen. Nutze GuV und Bilanz und runde auf eine Nachkommastelle.',
    umsatzrentabilitaet:
      'Diese Rentabilitätskennzahl setzt den Periodenerfolg zum Umsatz. Lies GuV-Werte und runde auf eine Nachkommastelle.',
  }
  return conceptual[task.kennzahl]
}

export const KENNZAHLEN_HUB_PATH = '/ueben/kennzahlen'

export type KennzahlId =
  | 'eigenkapitalquote'
  | 'fremdkapitalquote'
  | 'verschuldungsgrad'
  | 'deckungsgrad_a'
  | 'deckungsgrad_b'
  | 'liquiditaet_1'
  | 'liquiditaet_2'
  | 'liquiditaet_3'
  | 'eigenkapitalrentabilitaet'
  | 'gesamtkapitalrentabilitaet'
  | 'umsatzrentabilitaet'

export interface MiniLine {
  accountNumber: string
  amountCents: number
}

export interface MiniBalanceSheet {
  aktiva: MiniLine[]
  passiva: MiniLine[]
  anlagevermoegenCents: number
  umlaufvermoegenCents: number
  eigenkapitalCents: number
  fremdkapitalCents: number
  langfristigesFremdkapitalCents: number
  kurzfristigeVerbindlichkeitenCents: number
  fluessigeMittelCents: number
  forderungenCents: number
}

export interface MiniIncomeStatement {
  ertraege: MiniLine[]
  aufwendungen: MiniLine[]
  umsatzCents: number
  zinsaufwandCents: number
  jahresueberschussCents: number
}

export interface KennzahlFormula {
  id: KennzahlId
  title: string
  numerator: string
  denominator: string
  unit: 'prozent'
}

export const KENNZAHL_FORMULAS: Record<KennzahlId, KennzahlFormula> = {
  eigenkapitalquote: {
    id: 'eigenkapitalquote',
    title: 'Eigenkapitalquote',
    numerator: 'Eigenkapital',
    denominator: 'Gesamtkapital (Bilanzsumme)',
    unit: 'prozent',
  },
  fremdkapitalquote: {
    id: 'fremdkapitalquote',
    title: 'Fremdkapitalquote',
    numerator: 'Fremdkapital',
    denominator: 'Gesamtkapital (Bilanzsumme)',
    unit: 'prozent',
  },
  verschuldungsgrad: {
    id: 'verschuldungsgrad',
    title: 'Verschuldungsgrad',
    numerator: 'Fremdkapital',
    denominator: 'Eigenkapital',
    unit: 'prozent',
  },
  deckungsgrad_a: {
    id: 'deckungsgrad_a',
    title: 'Deckungsgrad A (Anlagendeckung I)',
    numerator: 'Eigenkapital',
    denominator: 'Anlagevermögen',
    unit: 'prozent',
  },
  deckungsgrad_b: {
    id: 'deckungsgrad_b',
    title: 'Deckungsgrad B (Anlagendeckung II)',
    numerator: 'Eigenkapital + langfristiges Fremdkapital',
    denominator: 'Anlagevermögen',
    unit: 'prozent',
  },
  liquiditaet_1: {
    id: 'liquiditaet_1',
    title: 'Liquidität 1. Grades (Barliquidität)',
    numerator: 'Flüssige Mittel',
    denominator: 'kurzfristige Verbindlichkeiten',
    unit: 'prozent',
  },
  liquiditaet_2: {
    id: 'liquiditaet_2',
    title: 'Liquidität 2. Grades',
    numerator: 'Flüssige Mittel + kurzfristige Forderungen',
    denominator: 'kurzfristige Verbindlichkeiten',
    unit: 'prozent',
  },
  liquiditaet_3: {
    id: 'liquiditaet_3',
    title: 'Liquidität 3. Grades',
    numerator: 'Umlaufvermögen',
    denominator: 'kurzfristige Verbindlichkeiten',
    unit: 'prozent',
  },
  eigenkapitalrentabilitaet: {
    id: 'eigenkapitalrentabilitaet',
    title: 'Eigenkapitalrentabilität',
    numerator: 'Jahresüberschuss',
    denominator: 'Eigenkapital',
    unit: 'prozent',
  },
  gesamtkapitalrentabilitaet: {
    id: 'gesamtkapitalrentabilitaet',
    title: 'Gesamtkapitalrentabilität',
    numerator: 'Jahresüberschuss + Fremdkapitalzinsen',
    denominator: 'Gesamtkapital (Bilanzsumme)',
    unit: 'prozent',
  },
  umsatzrentabilitaet: {
    id: 'umsatzrentabilitaet',
    title: 'Umsatzrentabilität',
    numerator: 'Jahresüberschuss',
    denominator: 'Umsatzerlöse',
    unit: 'prozent',
  },
}

export interface KennzahlenExercise {
  id: string
  title: string
  difficulty: LearningDifficulty
  kennzahl: KennzahlId
  prompt: string
  explanation: string
  interpretation: string
  formulaChoices: { id: KennzahlId; label: string }[]
  interpretationChoices: { id: string; label: string }[]
  expectedInterpretationId: string
  bilanz: MiniBalanceSheet
  guv?: MiniIncomeStatement
  numeratorCents: number
  denominatorCents: number
  expectedPercent: number
  roundedPercent: number
  tolerance: number
  maxPoints: number
}

export interface KennzahlenAnswer {
  formulaId: KennzahlId | ''
  valueInput: string
  interpretationId: string
}

const ACCOUNT_MAP = getAccountMap()
const ROUND_DIGITS = 1
const TOLERANCE = 0.1

function line(accountNumber: string, amountCents: number): MiniLine {
  return { accountNumber, amountCents }
}

function sheetA(): MiniBalanceSheet {
  return {
    aktiva: [
      line('087', 4_000_000),
      line('221', 1_800_000),
      line('240', 1_200_000),
      line('280', 2_200_000),
      line('282', 800_000),
    ],
    passiva: [line('300', 5_500_000), line('42', 3_000_000), line('44', 1_500_000)],
    anlagevermoegenCents: 4_000_000,
    umlaufvermoegenCents: 6_000_000,
    eigenkapitalCents: 5_500_000,
    fremdkapitalCents: 4_500_000,
    langfristigesFremdkapitalCents: 3_000_000,
    kurzfristigeVerbindlichkeitenCents: 1_500_000,
    fluessigeMittelCents: 3_000_000,
    forderungenCents: 1_200_000,
  }
}

function guvA(): MiniIncomeStatement {
  return {
    ertraege: [line('501', 18_000_000)],
    aufwendungen: [
      line('608', 9_000_000),
      line('670', 2_400_000),
      line('63', 3_600_000),
      line('751', 300_000),
    ],
    umsatzCents: 18_000_000,
    zinsaufwandCents: 300_000,
    jahresueberschussCents: 2_700_000,
  }
}

function sheetB(): MiniBalanceSheet {
  return {
    aktiva: [
      line('071', 8_000_000),
      line('221', 1_000_000),
      line('240', 2_000_000),
      line('280', 600_000),
      line('282', 400_000),
    ],
    passiva: [line('300', 4_800_000), line('42', 4_200_000), line('44', 3_000_000)],
    anlagevermoegenCents: 8_000_000,
    umlaufvermoegenCents: 4_000_000,
    eigenkapitalCents: 4_800_000,
    fremdkapitalCents: 7_200_000,
    langfristigesFremdkapitalCents: 4_200_000,
    kurzfristigeVerbindlichkeitenCents: 3_000_000,
    fluessigeMittelCents: 1_000_000,
    forderungenCents: 2_000_000,
  }
}

function guvB(): MiniIncomeStatement {
  return {
    ertraege: [line('501', 24_000_000)],
    aufwendungen: [
      line('608', 15_000_000),
      line('63', 5_000_000),
      line('670', 1_800_000),
      line('751', 420_000),
    ],
    umsatzCents: 24_000_000,
    zinsaufwandCents: 420_000,
    jahresueberschussCents: 1_780_000,
  }
}

function formulaChoicesFor(id: KennzahlId): { id: KennzahlId; label: string }[] {
  const distractors: Record<KennzahlId, KennzahlId[]> = {
    eigenkapitalquote: ['fremdkapitalquote', 'verschuldungsgrad'],
    fremdkapitalquote: ['eigenkapitalquote', 'verschuldungsgrad'],
    verschuldungsgrad: ['fremdkapitalquote', 'eigenkapitalquote'],
    deckungsgrad_a: ['deckungsgrad_b', 'eigenkapitalquote'],
    deckungsgrad_b: ['deckungsgrad_a', 'eigenkapitalquote'],
    liquiditaet_1: ['liquiditaet_2', 'liquiditaet_3'],
    liquiditaet_2: ['liquiditaet_1', 'liquiditaet_3'],
    liquiditaet_3: ['liquiditaet_1', 'liquiditaet_2'],
    eigenkapitalrentabilitaet: ['gesamtkapitalrentabilitaet', 'umsatzrentabilitaet'],
    gesamtkapitalrentabilitaet: ['eigenkapitalrentabilitaet', 'umsatzrentabilitaet'],
    umsatzrentabilitaet: ['eigenkapitalrentabilitaet', 'gesamtkapitalrentabilitaet'],
  }
  const ordered = [distractors[id][0]!, id, distractors[id][1]!]
  return ordered.map((choice) => ({
    id: choice,
    label: `${KENNZAHL_FORMULAS[choice].title}: ${KENNZAHL_FORMULAS[choice].numerator} / ${KENNZAHL_FORMULAS[choice].denominator} × 100`,
  }))
}

function buildExercise(
  partial: Omit<
    KennzahlenExercise,
    'expectedPercent' | 'roundedPercent' | 'tolerance' | 'maxPoints' | 'formulaChoices'
  > & { formulaChoices?: KennzahlenExercise['formulaChoices'] },
): KennzahlenExercise {
  const expectedPercent = ratioPercent(partial.numeratorCents, partial.denominatorCents)
  return {
    ...partial,
    formulaChoices: partial.formulaChoices ?? formulaChoicesFor(partial.kennzahl),
    expectedPercent,
    roundedPercent: roundHalfUp(expectedPercent, ROUND_DIGITS),
    tolerance: TOLERANCE,
    maxPoints: 4,
  }
}

export const KENNZAHLEN_EXERCISES: KennzahlenExercise[] = [
  buildExercise({
    id: 'kz-01',
    title: 'Eigenkapitalquote aus der Mini-Bilanz',
    difficulty: 'leicht',
    kennzahl: 'eigenkapitalquote',
    prompt:
      'Lies die Mini-Bilanz. Wähle die richtige Formel und berechne die Eigenkapitalquote in Prozent. Runde kaufmännisch auf eine Nachkommastelle. Komma oder Punkt sind erlaubt, Toleranz ±0,1 Prozentpunkte.',
    explanation:
      'Eigenkapitalquote = Eigenkapital / Gesamtkapital × 100. 55.000,00 / 100.000,00 × 100 = 55,0 %. Mehr als die Hälfte des Kapitals stammt von den Eigentümern.',
    interpretation:
      'Eine Eigenkapitalquote von 55 % gilt als solide: Das Unternehmen finanziert sich überwiegend selbst und ist weniger abhängig von Gläubigern.',
    interpretationChoices: [
      {
        id: 'solid',
        label: 'Solide: mehr als die Hälfte des Kapitals ist Eigenkapital.',
      },
      {
        id: 'critical',
        label: 'Kritisch: das Unternehmen ist überschuldet.',
      },
      {
        id: 'illiquid',
        label: 'Die Quote misst nur die Zahlungsfähigkeit, nicht die Kapitalstruktur.',
      },
    ],
    expectedInterpretationId: 'solid',
    bilanz: sheetA(),
    numeratorCents: 5_500_000,
    denominatorCents: 10_000_000,
  }),
  buildExercise({
    id: 'kz-02',
    title: 'Fremdkapitalquote berechnen',
    difficulty: 'leicht',
    kennzahl: 'fremdkapitalquote',
    prompt:
      'Berechne die Fremdkapitalquote in Prozent aus derselben Mini-Bilanz. Formel: Fremdkapital / Gesamtkapital × 100. Eine Nachkommastelle, Toleranz ±0,1.',
    explanation:
      'Fremdkapital = 30.000,00 + 15.000,00 = 45.000,00 €. 45.000,00 / 100.000,00 × 100 = 45,0 %. Zusammen mit der Eigenkapitalquote 55,0 % ergibt das 100 %.',
    interpretation:
      '45 % Fremdkapital bedeutet: Gläubiger finanzieren knapp die Hälfte der Bilanzsumme. Das ist tragfähig, solange Zins und Tilgung verdient werden.',
    interpretationChoices: [
      {
        id: 'share',
        label: '45 % der Bilanzsumme sind fremdfinanziert.',
      },
      {
        id: 'profit',
        label: 'Die Quote zeigt den Gewinnanteil am Umsatz.',
      },
      {
        id: 'cash',
        label: 'Die Quote zeigt, ob die Kasse die Schulden sofort deckt.',
      },
    ],
    expectedInterpretationId: 'share',
    bilanz: sheetA(),
    numeratorCents: 4_500_000,
    denominatorCents: 10_000_000,
  }),
  buildExercise({
    id: 'kz-03',
    title: 'Verschuldungsgrad mit Rundung',
    difficulty: 'mittel',
    kennzahl: 'verschuldungsgrad',
    prompt:
      'Berechne den Verschuldungsgrad in Prozent: Fremdkapital / Eigenkapital × 100. Runde kaufmännisch auf eine Nachkommastelle.',
    explanation:
      'Fremdkapital 45.000,00 € / Eigenkapital 55.000,00 € × 100 = 81,818… % → 81,8 %. Auf 1 € Eigenkapital kommen rund 0,82 € Fremdkapital.',
    interpretation:
      'Ein Verschuldungsgrad unter 100 % heißt: Das Eigenkapital übersteigt das Fremdkapital. Die Finanzierung ist eigenkapitalstärker.',
    interpretationChoices: [
      {
        id: 'below',
        label: 'Unter 100 %: Eigenkapital ist höher als Fremdkapital.',
      },
      {
        id: 'above',
        label: 'Über 200 %: das Unternehmen ist zahlungsunfähig.',
      },
      {
        id: 'sales',
        label: 'Der Wert entspricht der Umsatzrendite.',
      },
    ],
    expectedInterpretationId: 'below',
    bilanz: sheetA(),
    numeratorCents: 4_500_000,
    denominatorCents: 5_500_000,
  }),
  buildExercise({
    id: 'kz-04',
    title: 'Deckungsgrad A / Anlagendeckung I',
    difficulty: 'mittel',
    kennzahl: 'deckungsgrad_a',
    prompt:
      'Unternehmen B: Anlagevermögen 80.000,00 €, Eigenkapital 48.000,00 €. Berechne den Deckungsgrad A in Prozent. Werte unter 100 % bedeuten, dass Eigenkapital das Anlagevermögen nicht allein deckt.',
    explanation:
      'Deckungsgrad A = Eigenkapital / Anlagevermögen × 100 = 48.000,00 / 80.000,00 × 100 = 60,0 %. Die goldene Bilanzregel im engen Sinn ist nicht erfüllt.',
    interpretation:
      '60 % Anlagendeckung I heißt: 40 % des Anlagevermögens sind nicht durch Eigenkapital gedeckt und müssen über Fremdkapital finanziert werden.',
    interpretationChoices: [
      {
        id: 'short',
        label: 'Das Eigenkapital deckt das Anlagevermögen nicht vollständig.',
      },
      {
        id: 'full',
        label: 'Das Anlagevermögen ist vollständig mit Eigenkapital finanziert.',
      },
      {
        id: 'liq',
        label: 'Die Kennzahl misst nur die Barliquidität.',
      },
    ],
    expectedInterpretationId: 'short',
    bilanz: sheetB(),
    numeratorCents: 4_800_000,
    denominatorCents: 8_000_000,
  }),
  buildExercise({
    id: 'kz-05',
    title: 'Deckungsgrad B / Anlagendeckung II',
    difficulty: 'mittel',
    kennzahl: 'deckungsgrad_b',
    prompt:
      'Unternehmen A: Eigenkapital 55.000,00 €, langfristiges Fremdkapital 42 = 30.000,00 €, Anlagevermögen 40.000,00 €. Berechne den Deckungsgrad B in Prozent.',
    explanation:
      'Deckungsgrad B = (Eigenkapital + langfristiges Fremdkapital) / Anlagevermögen × 100 = (55.000,00 + 30.000,00) / 40.000,00 × 100 = 212,5 %.',
    interpretation:
      'Über 100 % Anlagendeckung II: Anlagevermögen ist durch Eigenkapital und langfristiges Fremdkapital gedeckt. Kurzfristige Schulden finanzieren kein Anlagevermögen.',
    interpretationChoices: [
      {
        id: 'covered',
        label: 'Anlagevermögen ist durch langfristiges Kapital gedeckt.',
      },
      {
        id: 'shortfunded',
        label: 'Anlagevermögen wird überwiegend kurzfristig finanziert.',
      },
      {
        id: 'loss',
        label: 'Die Kennzahl zeigt einen Jahresfehlbetrag.',
      },
    ],
    expectedInterpretationId: 'covered',
    bilanz: sheetA(),
    numeratorCents: 8_500_000,
    denominatorCents: 4_000_000,
  }),
  buildExercise({
    id: 'kz-06',
    title: 'Liquidität 1. Grades bei knapper Kasse',
    difficulty: 'mittel',
    kennzahl: 'liquiditaet_1',
    prompt:
      'Unternehmen B: flüssige Mittel 280 + 282 = 10.000,00 €, kurzfristige Verbindlichkeiten 44 = 30.000,00 €. Berechne die Liquidität 1. Grades in Prozent.',
    explanation:
      'Liquidität 1. Grades = flüssige Mittel / kurzfristige Verbindlichkeiten × 100 = 10.000,00 / 30.000,00 × 100 = 33,333… % → 33,3 %.',
    interpretation:
      '33,3 % Barliquidität ist knapp: Nur ein Drittel der kurzfristigen Schulden ist sofort zahlbar. Es besteht Liquiditätsrisiko, falls Forderungen ausfallen.',
    interpretationChoices: [
      {
        id: 'risk',
        label: 'Knapp: nur ein Teil der kurzfristigen Schulden ist sofort zahlbar.',
      },
      {
        id: 'safe',
        label: 'Sicher: alle kurzfristigen Schulden sind bar gedeckt.',
      },
      {
        id: 'equity',
        label: 'Die Kennzahl misst die Eigenkapitalquote.',
      },
    ],
    expectedInterpretationId: 'risk',
    bilanz: sheetB(),
    numeratorCents: 1_000_000,
    denominatorCents: 3_000_000,
  }),
  buildExercise({
    id: 'kz-07',
    title: 'Liquidität 2. Grades',
    difficulty: 'mittel',
    kennzahl: 'liquiditaet_2',
    prompt:
      'Unternehmen A: flüssige Mittel 30.000,00 €, Forderungen 12.000,00 €, kurzfristige Verbindlichkeiten 15.000,00 €. Berechne die Liquidität 2. Grades in Prozent.',
    explanation:
      'Liquidität 2. Grades = (flüssige Mittel + Forderungen) / kurzfristige Verbindlichkeiten × 100 = 42.000,00 / 15.000,00 × 100 = 280,0 %.',
    interpretation:
      '280 % bedeutet: Geld und Forderungen decken die kurzfristigen Schulden mehrfach. Die Zahlungsfähigkeit ist komfortabel, sofern die Forderungen eingehen.',
    interpretationChoices: [
      {
        id: 'ok',
        label: 'Komfortabel: Geld und Forderungen decken die kurzfristigen Schulden.',
      },
      {
        id: 'bad',
        label: 'Kritisch: die Schulden sind höher als Geld plus Forderungen.',
      },
      {
        id: 'profit',
        label: 'Die Kennzahl ist eine Rentabilität.',
      },
    ],
    expectedInterpretationId: 'ok',
    bilanz: sheetA(),
    numeratorCents: 4_200_000,
    denominatorCents: 1_500_000,
  }),
  buildExercise({
    id: 'kz-08',
    title: 'Liquidität 3. Grades',
    difficulty: 'leicht',
    kennzahl: 'liquiditaet_3',
    prompt:
      'Unternehmen B: Umlaufvermögen 40.000,00 €, kurzfristige Verbindlichkeiten 30.000,00 €. Berechne die Liquidität 3. Grades in Prozent.',
    explanation:
      'Liquidität 3. Grades = Umlaufvermögen / kurzfristige Verbindlichkeiten × 100 = 40.000,00 / 30.000,00 × 100 = 133,333… % → 133,3 %.',
    interpretation:
      'Über 100 %: Das Umlaufvermögen deckt die kurzfristigen Schulden. Ein Teil steckt aber in Vorräten und ist nicht sofort zahlungswirksam.',
    interpretationChoices: [
      {
        id: 'covers',
        label: 'Umlaufvermögen deckt die kurzfristigen Schulden, Vorräte sind aber gebunden.',
      },
      {
        id: 'cashonly',
        label: 'Nur die Kasse zählt, Vorräte und Forderungen bleiben außen vor.',
      },
      {
        id: 'loss',
        label: 'Unter 100 % wäre hier das Ergebnis, die Firma ist illiquide.',
      },
    ],
    expectedInterpretationId: 'covers',
    bilanz: sheetB(),
    numeratorCents: 4_000_000,
    denominatorCents: 3_000_000,
  }),
  buildExercise({
    id: 'kz-09',
    title: 'Eigenkapitalrentabilität',
    difficulty: 'mittel',
    kennzahl: 'eigenkapitalrentabilitaet',
    prompt:
      'Unternehmen A: Jahresüberschuss 27.000,00 €, Eigenkapital 55.000,00 €. Berechne die Eigenkapitalrentabilität in Prozent. Eine Nachkommastelle.',
    explanation:
      'Eigenkapitalrentabilität = Jahresüberschuss / Eigenkapital × 100 = 27.000,00 / 55.000,00 × 100 = 49,090… % → 49,1 %.',
    interpretation:
      '49,1 % Eigenkapitalrentabilität ist sehr hoch: Das eingesetzte Eigenkapital hat sich im Jahr fast zur Hälfte verzinst.',
    interpretationChoices: [
      {
        id: 'high',
        label: 'Hoch: das Eigenkapital hat sich stark verzinst.',
      },
      {
        id: 'zero',
        label: 'Die Firma hat keinen Gewinn erzielt.',
      },
      {
        id: 'debt',
        label: 'Die Kennzahl misst nur die Verschuldung.',
      },
    ],
    expectedInterpretationId: 'high',
    bilanz: sheetA(),
    guv: guvA(),
    numeratorCents: 2_700_000,
    denominatorCents: 5_500_000,
  }),
  buildExercise({
    id: 'kz-10',
    title: 'Gesamtkapitalrentabilität mit Zinsen',
    difficulty: 'schwer',
    kennzahl: 'gesamtkapitalrentabilitaet',
    prompt:
      'Unternehmen B: Jahresüberschuss 17.800,00 €, Zinsaufwendungen 4.200,00 €, Bilanzsumme 120.000,00 €. Berechne die Gesamtkapitalrentabilität in Prozent. Die Zinsen gehören in den Zähler, weil sie Entgelt für das gesamte Kapital sind.',
    explanation:
      'Gesamtkapitalrentabilität = (Jahresüberschuss + Fremdkapitalzinsen) / Gesamtkapital × 100 = (17.800,00 + 4.200,00) / 120.000,00 × 100 = 18,333… % → 18,3 %.',
    interpretation:
      '18,3 % Gesamtkapitalrentabilität zeigt, wie viel das gesamte eingesetzte Kapital erwirtschaftet hat — unabhängig davon, ob es Eigen- oder Fremdkapital ist.',
    interpretationChoices: [
      {
        id: 'total',
        label: 'Sie misst die Verzinsung des gesamten Kapitals inklusive Zinsen.',
      },
      {
        id: 'equityonly',
        label: 'Sie darf nur das Eigenkapital im Nenner haben.',
      },
      {
        id: 'liq',
        label: 'Sie misst die Zahlungsfähigkeit.',
      },
    ],
    expectedInterpretationId: 'total',
    bilanz: sheetB(),
    guv: guvB(),
    numeratorCents: 2_200_000,
    denominatorCents: 12_000_000,
  }),
  buildExercise({
    id: 'kz-11',
    title: 'Umsatzrentabilität',
    difficulty: 'leicht',
    kennzahl: 'umsatzrentabilitaet',
    prompt:
      'Unternehmen A: Jahresüberschuss 27.000,00 €, Umsatzerlöse 501 = 180.000,00 €. Berechne die Umsatzrentabilität in Prozent.',
    explanation:
      'Umsatzrentabilität = Jahresüberschuss / Umsatzerlöse × 100 = 27.000,00 / 180.000,00 × 100 = 15,0 %. Von 1 € Umsatz bleiben 15 Cent Gewinn.',
    interpretation:
      '15 % Umsatzrendite heißt: Nach allen Aufwendungen bleiben 15 Cent je Euro Umsatz als Jahresüberschuss.',
    interpretationChoices: [
      {
        id: 'margin',
        label: '15 Cent Gewinn je Euro Umsatz.',
      },
      {
        id: 'equity',
        label: 'Die Kennzahl teilt den Gewinn durch das Eigenkapital.',
      },
      {
        id: 'cash',
        label: 'Die Kennzahl misst die Barliquidität.',
      },
    ],
    expectedInterpretationId: 'margin',
    bilanz: sheetA(),
    guv: guvA(),
    numeratorCents: 2_700_000,
    denominatorCents: 18_000_000,
  }),
  buildExercise({
    id: 'kz-12',
    title: 'Liquiditätsrisiko erkennen und nachrechnen',
    difficulty: 'schwer',
    kennzahl: 'liquiditaet_1',
    prompt:
      'Unternehmen B wirkt auf den ersten Blick profitabel, die Kasse ist aber dünn. Wähle die passende Liquiditätskennzahl für die sofortige Zahlungsfähigkeit, berechne sie und beurteile das Risiko.',
    explanation:
      'Für die sofortige Zahlungsfähigkeit gilt die Liquidität 1. Grades: 10.000,00 / 30.000,00 × 100 = 33,3 %. Trotz Gewinn droht ein Engpass, wenn die 44-Verbindlichkeiten fällig werden.',
    interpretation:
      'Gewinn und Liquidität sind verschieden. 33,3 % Barliquidität ist ein Warnsignal, auch wenn die GuV einen Jahresüberschuss zeigt.',
    interpretationChoices: [
      {
        id: 'warn',
        label: 'Warnsignal: trotz Gewinn ist die sofortige Zahlungsfähigkeit knapp.',
      },
      {
        id: 'fine',
        label: 'Unkritisch: der Gewinn beweist ausreichende Liquidität.',
      },
      {
        id: 'equity',
        label: 'Nur die Eigenkapitalquote entscheidet über Zahlungsfähigkeit.',
      },
    ],
    expectedInterpretationId: 'warn',
    bilanz: sheetB(),
    guv: guvB(),
    numeratorCents: 1_000_000,
    denominatorCents: 3_000_000,
  }),
]

export function getKennzahlenExercise(id: string): KennzahlenExercise | undefined {
  return KENNZAHLEN_EXERCISES.find((task) => task.id === id)
}

export function kennzahlenExercisePath(id: string): string {
  return `${KENNZAHLEN_HUB_PATH}/${id}`
}

export function emptyKennzahlenAnswer(): KennzahlenAnswer {
  return { formulaId: '', valueInput: '', interpretationId: '' }
}

export function evaluateKennzahlenExercise(
  task: KennzahlenExercise,
  answer: KennzahlenAnswer,
): PracticeCheckResult {
  const formula = KENNZAHL_FORMULAS[task.kennzahl]
  const steps = kennzahlenSteps(task)
  const hint = kennzahlenHint(task)

  if (answer.formulaId !== task.kennzahl) {
    return checkResult(
      false,
      'Noch nicht die passende Formel. Überlege, welche Größen diese Kennzahl ins Verhältnis setzt — ohne die Rechnung schon einzusetzen.',
      task.explanation,
      steps,
      hint,
    )
  }

  const parsed = parseDecimalInput(answer.valueInput)
  if (parsed === null) {
    return checkResult(
      false,
      'Bitte eine Zahl eingeben, zum Beispiel 40,5 oder 40.5.',
      task.explanation,
      steps,
      hint,
    )
  }

  if (!withinTolerance(parsed, task.roundedPercent, task.tolerance)) {
    return checkResult(
      false,
      'Noch nicht richtig. Prüfe Zähler und Nenner in der Mini-Bilanz bzw. GuV und runde auf eine Nachkommastelle (Toleranz ±0,1).',
      task.explanation,
      steps,
      hint,
    )
  }

  if (answer.interpretationId !== task.expectedInterpretationId) {
    return checkResult(
      false,
      'Der Wert stimmt, die Deutung noch nicht. Überlege, was die Kennzahl über Finanzierung oder Liquidität aussagt.',
      task.explanation,
      steps,
      hint,
    )
  }

  return checkResult(
    true,
    `Richtig. ${formula.title} = ${formatDecimalDe(task.roundedPercent, 1)} %. ${task.interpretation}`,
    task.explanation,
    steps,
    hint,
  )
}

export function kennzahlenSteps(task: KennzahlenExercise): string[] {
  const formula = KENNZAHL_FORMULAS[task.kennzahl]
  return [
    `Formel: ${formula.numerator} / ${formula.denominator} × 100.`,
    `Zähler: ${formatEuroFromCents(task.numeratorCents)} €.`,
    `Nenner: ${formatEuroFromCents(task.denominatorCents)} €.`,
    `Rechnung: ${formatEuroFromCents(task.numeratorCents)} / ${formatEuroFromCents(task.denominatorCents)} × 100 = ${formatDecimalDe(task.expectedPercent, 4)} %.`,
    `Gerundet: ${formatDecimalDe(task.roundedPercent, 1)} %.`,
    task.interpretation,
  ]
}

export function miniBalanceIsBalanced(sheet: MiniBalanceSheet): boolean {
  const aktiva = sheet.aktiva.reduce((sum, item) => sum + item.amountCents, 0)
  const passiva = sheet.passiva.reduce((sum, item) => sum + item.amountCents, 0)
  return aktiva === passiva && aktiva > 0
}

export function miniBalanceSum(sheet: MiniBalanceSheet): number {
  return sheet.aktiva.reduce((sum, item) => sum + item.amountCents, 0)
}

export function miniGuvMatches(guv: MiniIncomeStatement): boolean {
  const ertrag = guv.ertraege.reduce((sum, item) => sum + item.amountCents, 0)
  const aufwand = guv.aufwendungen.reduce((sum, item) => sum + item.amountCents, 0)
  return ertrag - aufwand === guv.jahresueberschussCents
}

export function unknownKennzahlenAccounts(task: KennzahlenExercise): string[] {
  const known = new Set(chartOfAccounts.map((account) => account.number))
  const numbers = [
    ...task.bilanz.aktiva.map((item) => item.accountNumber),
    ...task.bilanz.passiva.map((item) => item.accountNumber),
    ...(task.guv?.ertraege.map((item) => item.accountNumber) ?? []),
    ...(task.guv?.aufwendungen.map((item) => item.accountNumber) ?? []),
  ]
  return [...new Set(numbers.filter((number) => !known.has(number)))]
}

export function accountLabel(accountNumber: string): string {
  const account = ACCOUNT_MAP.get(accountNumber)
  return account ? `${account.number} ${account.name}` : accountNumber
}

export function sheetStructureHolds(sheet: MiniBalanceSheet): boolean {
  const aktiva = miniBalanceSum(sheet)
  const anlage = sheet.aktiva
    .filter((item) => ['071', '087'].includes(item.accountNumber))
    .reduce((sum, item) => sum + item.amountCents, 0)
  const umlauf = aktiva - anlage
  const eigenkapital = sheet.passiva
    .filter((item) => item.accountNumber === '300')
    .reduce((sum, item) => sum + item.amountCents, 0)
  const fremdkapital = sheet.passiva
    .filter((item) => item.accountNumber !== '300')
    .reduce((sum, item) => sum + item.amountCents, 0)
  const langfristig = sheet.passiva
    .filter((item) => item.accountNumber === '42')
    .reduce((sum, item) => sum + item.amountCents, 0)
  const kurzfristig = sheet.passiva
    .filter((item) => item.accountNumber === '44')
    .reduce((sum, item) => sum + item.amountCents, 0)
  const fluessig = sheet.aktiva
    .filter((item) => item.accountNumber === '280' || item.accountNumber === '282')
    .reduce((sum, item) => sum + item.amountCents, 0)
  const forderungen = sheet.aktiva
    .filter((item) => item.accountNumber === '240')
    .reduce((sum, item) => sum + item.amountCents, 0)

  return (
    anlage === sheet.anlagevermoegenCents &&
    umlauf === sheet.umlaufvermoegenCents &&
    eigenkapital === sheet.eigenkapitalCents &&
    fremdkapital === sheet.fremdkapitalCents &&
    langfristig === sheet.langfristigesFremdkapitalCents &&
    kurzfristig === sheet.kurzfristigeVerbindlichkeitenCents &&
    fluessig === sheet.fluessigeMittelCents &&
    forderungen === sheet.forderungenCents &&
    eigenkapital + fremdkapital === aktiva
  )
}
