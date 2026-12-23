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
    cashflow:
      'Der indirekte Mittelzufluss startet beim Periodenerfolg und korrigiert um Posten ohne Zahlungswirkung. Addiere die Abnutzung des Anlagevermögens und beachte Veränderungen langfristiger Rückstellungen.',
    anlagenintensitaet:
      'Diese Strukturkennzahl zeigt, wie stark das Vermögen langfristig gebunden ist. Vergleiche den langfristigen Vermögensblock mit der Bilanzsumme und runde auf eine Nachkommastelle.',
    umlaufintensitaet:
      'Diese Strukturkennzahl zeigt den Anteil kurzfristig gebundenen Vermögens. Vergleiche den kurzfristigen Vermögensblock mit der Bilanzsumme und runde auf eine Nachkommastelle.',
    leverage:
      'Beim Leverage vergleichst du die Verzinsung des gesamten Kapitals mit dem Kreditzins. Liegt die Gesamtrentabilität über dem Zinssatz, verstärkt Fremdkapital die Rendite der Eigentümer.',
    max_darlehen:
      'Gesucht ist der zusätzliche Kreditspielraum, bis die Eigenkapitalquote auf den Zielwert sinkt. Halte das Eigenkapital fest, lies die heutige Bilanzsumme und rechne in Euro mit zwei Nachkommastellen.',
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
  | 'cashflow'
  | 'anlagenintensitaet'
  | 'umlaufintensitaet'
  | 'leverage'
  | 'max_darlehen'

export type KennzahlUnit = 'prozent' | 'euro'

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
  /** Optional für indirekten Cashflow. */
  abschreibungenCents?: number
  /** Positive Zahl = Erhöhung der langfristigen Rückstellungen. */
  deltaLangfristigeRueckstellungenCents?: number
}

export interface KennzahlFormula {
  id: KennzahlId
  title: string
  numerator: string
  denominator: string
  unit: KennzahlUnit
  /** Freitext für Nicht-Quoten (z. B. indirekter Cashflow). */
  expression?: string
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
  cashflow: {
    id: 'cashflow',
    title: 'Cashflow (indirekt)',
    numerator: 'Jahresüberschuss + Abschreibungen ± Δ langfristige Rückstellungen',
    denominator: 'kein Quotient',
    unit: 'euro',
    expression:
      'Cashflow = Jahresüberschuss + Abschreibungen ± Veränderung langfristiger Rückstellungen',
  },
  anlagenintensitaet: {
    id: 'anlagenintensitaet',
    title: 'Anlagenintensität',
    numerator: 'Anlagevermögen',
    denominator: 'Gesamtkapital (Bilanzsumme)',
    unit: 'prozent',
  },
  umlaufintensitaet: {
    id: 'umlaufintensitaet',
    title: 'Umlaufintensität',
    numerator: 'Umlaufvermögen',
    denominator: 'Gesamtkapital (Bilanzsumme)',
    unit: 'prozent',
  },
  leverage: {
    id: 'leverage',
    title: 'Leverage-Effekt (Eigenkapitalrentabilität)',
    numerator: 'Jahresüberschuss',
    denominator: 'Eigenkapital',
    unit: 'prozent',
    expression:
      'Positiver Leverage, wenn Gesamtkapitalrentabilität > Fremdkapitalzinssatz; dann steigt die Eigenkapitalrentabilität mit dem Verschuldungsgrad',
  },
  max_darlehen: {
    id: 'max_darlehen',
    title: 'Maximale zusätzliche Darlehensaufnahme',
    numerator: 'Eigenkapital / Ziel-Eigenkapitalquote − Gesamtkapital',
    denominator: 'kein Quotient',
    unit: 'euro',
    expression: 'D = EK / Ziel-EK-Quote − Gesamtkapital',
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

function formulaLabel(id: KennzahlId): string {
  const formula = KENNZAHL_FORMULAS[id]
  if (formula.unit === 'euro') {
    return `${formula.title}: ${formula.expression ?? formula.numerator}`
  }
  return `${formula.title}: ${formula.numerator} / ${formula.denominator} × 100`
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
    cashflow: ['eigenkapitalrentabilitaet', 'liquiditaet_1'],
    anlagenintensitaet: ['umlaufintensitaet', 'eigenkapitalquote'],
    umlaufintensitaet: ['anlagenintensitaet', 'liquiditaet_3'],
    leverage: ['gesamtkapitalrentabilitaet', 'eigenkapitalrentabilitaet'],
    max_darlehen: ['eigenkapitalquote', 'verschuldungsgrad'],
  }
  const ordered = [distractors[id][0]!, id, distractors[id][1]!]
  return ordered.map((choice) => ({
    id: choice,
    label: formulaLabel(choice),
  }))
}

function buildExercise(
  partial: Omit<
    KennzahlenExercise,
    'expectedPercent' | 'roundedPercent' | 'tolerance' | 'maxPoints' | 'formulaChoices'
  > & {
    formulaChoices?: KennzahlenExercise['formulaChoices']
    /** Bei Euro-Kennzahlen: absoluter Euro-Betrag statt Quote. */
    expectedEuro?: number
    toleranceOverride?: number
    roundDigits?: number
  },
): KennzahlenExercise {
  const formula = KENNZAHL_FORMULAS[partial.kennzahl]
  const digits = partial.roundDigits ?? (formula.unit === 'euro' ? 2 : ROUND_DIGITS)
  const expectedPercent =
    formula.unit === 'euro'
      ? (partial.expectedEuro ?? partial.numeratorCents / 100)
      : ratioPercent(partial.numeratorCents, partial.denominatorCents)
  const { expectedEuro: _euro, toleranceOverride, roundDigits: _digits, ...rest } = partial
  return {
    ...rest,
    formulaChoices: partial.formulaChoices ?? formulaChoicesFor(partial.kennzahl),
    expectedPercent,
    roundedPercent: roundHalfUp(expectedPercent, digits),
    tolerance: toleranceOverride ?? (formula.unit === 'euro' ? 0.01 : TOLERANCE),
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
  buildExercise({
    id: 'kz-13',
    title: 'Indirekter Cashflow',
    difficulty: 'mittel',
    kennzahl: 'cashflow',
    prompt:
      'Neckar AG: Jahresüberschuss 42.000,00 €, Abschreibungen 18.500,00 €, langfristige Rückstellungen steigen um 3.200,00 €. Ermittle den indirekten Cashflow in Euro (zwei Nachkommastellen, Toleranz ±0,01).',
    explanation:
      'Cashflow = 42.000,00 + 18.500,00 + 3.200,00 = 63.700,00 €. Die Erhöhung langfristiger Rückstellungen ist nicht zahlungswirksam und wird addiert.',
    interpretation:
      '63.700,00 € innenfinanzierter Mittelzufluss: Der Erfolg reicht aus, um Abschreibungen und Rückstellungsbildung zu „verdienen“.',
    interpretationChoices: [
      {
        id: 'innen',
        label: 'Positiver Innenfinanzierungsbeitrag aus dem laufenden Ergebnis.',
      },
      {
        id: 'verlust',
        label: 'Der Cashflow ist negativ, weil Rückstellungen steigen.',
      },
      {
        id: 'bilanz',
        label: 'Der Cashflow entspricht immer der Bilanzsumme.',
      },
    ],
    expectedInterpretationId: 'innen',
    bilanz: sheetA(),
    guv: {
      ertraege: [line('501', 12_000_000)],
      aufwendungen: [
        line('608', 5_000_000),
        line('650', 1_850_000),
        line('63', 950_000),
      ],
      umsatzCents: 12_000_000,
      zinsaufwandCents: 0,
      jahresueberschussCents: 4_200_000,
      abschreibungenCents: 1_850_000,
      deltaLangfristigeRueckstellungenCents: 320_000,
    },
    numeratorCents: 6_370_000,
    denominatorCents: 100,
    expectedEuro: 63_700,
  }),
  buildExercise({
    id: 'kz-14',
    title: 'Anlagenintensität',
    difficulty: 'leicht',
    kennzahl: 'anlagenintensitaet',
    prompt:
      'Unternehmen A: Anlagevermögen 40.000,00 €, Bilanzsumme 100.000,00 €. Berechne die Anlagenintensität in Prozent (eine Nachkommastelle).',
    explanation: 'Anlagenintensität = 40.000 / 100.000 × 100 = 40,0 %.',
    interpretation:
      '40 % Anlagenintensität: Ein gemäßigter Anteil des Vermögens ist langfristig gebunden.',
    interpretationChoices: [
      {
        id: 'moderat',
        label: 'Moderat: rund 40 % des Vermögens sind langfristig gebunden.',
      },
      {
        id: 'zero',
        label: 'Es gibt kein Anlagevermögen.',
      },
      {
        id: 'liq',
        label: 'Die Kennzahl misst nur die Barliquidität.',
      },
    ],
    expectedInterpretationId: 'moderat',
    bilanz: sheetA(),
    numeratorCents: 4_000_000,
    denominatorCents: 10_000_000,
  }),
  buildExercise({
    id: 'kz-15',
    title: 'Umlaufintensität',
    difficulty: 'leicht',
    kennzahl: 'umlaufintensitaet',
    prompt:
      'Unternehmen A: Umlaufvermögen 60.000,00 €, Bilanzsumme 100.000,00 €. Berechne die Umlaufintensität in Prozent.',
    explanation:
      'Umlaufintensität = 60.000 / 100.000 × 100 = 60,0 %. Zusammen mit der Anlagenintensität 40 % ergibt das 100 %.',
    interpretation:
      '60 % Umlaufintensität heißt: Der größere Teil des Vermögens steckt in Vorräten, Forderungen und liquiden Mitteln.',
    interpretationChoices: [
      {
        id: 'uv',
        label: 'Mehr als die Hälfte des Vermögens ist kurzfristig gebunden.',
      },
      {
        id: 'av',
        label: 'Das Anlagevermögen übersteigt das Umlaufvermögen.',
      },
      {
        id: 'ek',
        label: 'Die Kennzahl ist die Eigenkapitalquote.',
      },
    ],
    expectedInterpretationId: 'uv',
    bilanz: sheetA(),
    numeratorCents: 6_000_000,
    denominatorCents: 10_000_000,
  }),
  buildExercise({
    id: 'kz-16',
    title: 'Leverage-Effekt beurteilen',
    difficulty: 'schwer',
    kennzahl: 'leverage',
    prompt:
      'Donau AG: Jahresüberschuss 12.000,00 €, Eigenkapital 80.000,00 €, Gesamtkapital 200.000,00 €, Zinsaufwand 6.000,00 €. Berechne die Eigenkapitalrentabilität in Prozent und beurteile den Leverage (GKR vs. FK-Zins 5 %).',
    explanation:
      'EKR = 12.000 / 80.000 × 100 = 15,0 %. GKR = (12.000 + 6.000) / 200.000 × 100 = 9,0 %. FK-Zins = 6.000 / 120.000 = 5 %. Da GKR 9 % > i 5 %, wirkt der Leverage positiv: EKR liegt über GKR.',
    interpretation:
      'Positiver Leverage: Die Gesamtkapitalrentabilität übersteigt den Fremdkapitalzins, deshalb ist die Eigenkapitalrentabilität höher als die Gesamtkapitalrentabilität.',
    interpretationChoices: [
      {
        id: 'positiv',
        label: 'Positiver Leverage: GKR liegt über dem FK-Zins, EKR wird verstärkt.',
      },
      {
        id: 'negativ',
        label: 'Negativer Leverage: der FK-Zins liegt über der GKR.',
      },
      {
        id: 'neutral',
        label: 'Kein Leverage, weil Eigenkapital und Fremdkapital gleich hoch sind.',
      },
    ],
    expectedInterpretationId: 'positiv',
    bilanz: {
      aktiva: [
        line('071', 12_000_000),
        line('221', 3_000_000),
        line('240', 2_500_000),
        line('280', 2_000_000),
        line('282', 500_000),
      ],
      passiva: [line('300', 8_000_000), line('42', 7_000_000), line('44', 5_000_000)],
      anlagevermoegenCents: 12_000_000,
      umlaufvermoegenCents: 8_000_000,
      eigenkapitalCents: 8_000_000,
      fremdkapitalCents: 12_000_000,
      langfristigesFremdkapitalCents: 7_000_000,
      kurzfristigeVerbindlichkeitenCents: 5_000_000,
      fluessigeMittelCents: 2_500_000,
      forderungenCents: 2_500_000,
    },
    guv: {
      ertraege: [line('501', 30_000_000)],
      aufwendungen: [
        line('608', 18_000_000),
        line('650', 3_200_000),
        line('63', 7_000_000),
        line('751', 600_000),
      ],
      umsatzCents: 30_000_000,
      zinsaufwandCents: 600_000,
      jahresueberschussCents: 1_200_000,
    },
    numeratorCents: 1_200_000,
    denominatorCents: 8_000_000,
  }),
  buildExercise({
    id: 'kz-17',
    title: 'Anlagendeckungsgrad I und II',
    difficulty: 'mittel',
    kennzahl: 'deckungsgrad_b',
    prompt:
      'Rhein GmbH: Anlagevermögen 50.000,00 €, Eigenkapital 30.000,00 €, langfristiges Fremdkapital 42 = 40.000,00 €. Berechne den Anlagendeckungsgrad II in Prozent. Zur Einordnung: Anlagendeckung I nutzt nur das Eigenkapital, Anlagendeckung II zusätzlich das langfristige Fremdkapital.',
    explanation:
      'Anlagendeckungsgrad II = (Eigenkapital + langfristiges Fremdkapital) / Anlagevermögen × 100 = (30.000,00 + 40.000,00) / 50.000,00 × 100 = 140,0 %. Anlagendeckung I wäre 30.000 / 50.000 × 100 = 60,0 % und läge unter 100 %.',
    interpretation:
      '140 % Anlagendeckung II: Anlagevermögen ist durch Eigenkapital und langfristiges Fremdkapital gedeckt. Die enge goldene Bilanzregel (nur Eigenkapital) ist mit 60 % Anlagendeckung I nicht erfüllt.',
    interpretationChoices: [
      {
        id: 'weit',
        label:
          'Anlagendeckung II über 100 %: langfristiges Kapital deckt das Anlagevermögen; Anlagendeckung I allein reicht nicht.',
      },
      {
        id: 'eng',
        label: 'Schon das Eigenkapital allein deckt das Anlagevermögen vollständig.',
      },
      {
        id: 'kurz',
        label: 'Das Anlagevermögen wird überwiegend mit kurzfristigen Schulden finanziert.',
      },
    ],
    expectedInterpretationId: 'weit',
    bilanz: {
      aktiva: [
        line('071', 5_000_000),
        line('221', 1_500_000),
        line('240', 1_000_000),
        line('280', 1_200_000),
        line('282', 300_000),
      ],
      passiva: [line('300', 3_000_000), line('42', 4_000_000), line('44', 2_000_000)],
      anlagevermoegenCents: 5_000_000,
      umlaufvermoegenCents: 4_000_000,
      eigenkapitalCents: 3_000_000,
      fremdkapitalCents: 6_000_000,
      langfristigesFremdkapitalCents: 4_000_000,
      kurzfristigeVerbindlichkeitenCents: 2_000_000,
      fluessigeMittelCents: 1_500_000,
      forderungenCents: 1_000_000,
    },
    numeratorCents: 7_000_000,
    denominatorCents: 5_000_000,
  }),
  buildExercise({
    id: 'kz-18',
    title: 'Umsatzrentabilität der Main AG',
    difficulty: 'leicht',
    kennzahl: 'umsatzrentabilitaet',
    prompt:
      'Main AG: Jahresüberschuss 18.400,00 €, Umsatzerlöse 501 = 230.000,00 €. Berechne die Umsatzrentabilität in Prozent. Eine Nachkommastelle.',
    explanation:
      'Umsatzrentabilität = Jahresüberschuss / Umsatzerlöse × 100 = 18.400,00 / 230.000,00 × 100 = 8,0 %. Von 1 € Umsatz bleiben 8 Cent Jahresüberschuss.',
    interpretation:
      '8 % Umsatzrendite heißt: Nach allen Aufwendungen bleiben 8 Cent je Euro Umsatz als Jahresüberschuss.',
    interpretationChoices: [
      {
        id: 'marge',
        label: '8 Cent Gewinn je Euro Umsatz.',
      },
      {
        id: 'ek',
        label: 'Die Kennzahl teilt den Gewinn durch das Eigenkapital.',
      },
      {
        id: 'liq',
        label: 'Die Kennzahl misst die Barliquidität.',
      },
    ],
    expectedInterpretationId: 'marge',
    bilanz: {
      aktiva: [
        line('087', 6_000_000),
        line('221', 2_400_000),
        line('240', 1_600_000),
        line('280', 1_500_000),
        line('282', 500_000),
      ],
      passiva: [line('300', 7_200_000), line('42', 2_800_000), line('44', 2_000_000)],
      anlagevermoegenCents: 6_000_000,
      umlaufvermoegenCents: 6_000_000,
      eigenkapitalCents: 7_200_000,
      fremdkapitalCents: 4_800_000,
      langfristigesFremdkapitalCents: 2_800_000,
      kurzfristigeVerbindlichkeitenCents: 2_000_000,
      fluessigeMittelCents: 2_000_000,
      forderungenCents: 1_600_000,
    },
    guv: {
      ertraege: [line('501', 23_000_000)],
      aufwendungen: [
        line('608', 14_000_000),
        line('670', 3_160_000),
        line('63', 4_000_000),
      ],
      umsatzCents: 23_000_000,
      zinsaufwandCents: 0,
      jahresueberschussCents: 1_840_000,
    },
    numeratorCents: 1_840_000,
    denominatorCents: 23_000_000,
  }),
  buildExercise({
    id: 'kz-19',
    title: 'Maximale zusätzliche Darlehensaufnahme',
    difficulty: 'schwer',
    kennzahl: 'max_darlehen',
    prompt:
      'Donau AG: Eigenkapital 80.000,00 €, Gesamtkapital 200.000,00 €. Die Eigenkapitalquote soll nicht unter 30 % fallen. Ermittle die maximale zusätzliche Darlehensaufnahme in Euro (zwei Nachkommastellen, Toleranz ±0,01). Das Eigenkapital bleibt unverändert.',
    explanation:
      'D = EK / Ziel-EK-Quote − Gesamtkapital = 80.000,00 / 0,30 − 200.000,00 = 266.666,67 − 200.000,00 = 66.666,67 €. Mehr zusätzliches Fremdkapital würde die Eigenkapitalquote unter 30 % drücken.',
    interpretation:
      'Höchstens 66.666,67 € zusätzliches Darlehen sind möglich, wenn die Eigenkapitalquote 30 % nicht unterschreiten soll. Darüber sinkt die Quote, weil nur das Gesamtkapital steigt.',
    interpretationChoices: [
      {
        id: 'spielraum',
        label:
          'Bis zu diesem Betrag darf zusätzlich Fremdkapital aufgenommen werden, ohne die Ziel-EK-Quote zu unterschreiten.',
      },
      {
        id: 'tilgung',
        label: 'Der Betrag ist die notwendige Tilgung, um die Quote zu erreichen.',
      },
      {
        id: 'gewinn',
        label: 'Der Betrag entspricht dem Jahresüberschuss, der thesauriert werden muss.',
      },
    ],
    expectedInterpretationId: 'spielraum',
    bilanz: {
      aktiva: [
        line('071', 12_000_000),
        line('221', 3_000_000),
        line('240', 2_500_000),
        line('280', 2_000_000),
        line('282', 500_000),
      ],
      passiva: [line('300', 8_000_000), line('42', 7_000_000), line('44', 5_000_000)],
      anlagevermoegenCents: 12_000_000,
      umlaufvermoegenCents: 8_000_000,
      eigenkapitalCents: 8_000_000,
      fremdkapitalCents: 12_000_000,
      langfristigesFremdkapitalCents: 7_000_000,
      kurzfristigeVerbindlichkeitenCents: 5_000_000,
      fluessigeMittelCents: 2_500_000,
      forderungenCents: 2_500_000,
    },
    numeratorCents: 6_666_667,
    denominatorCents: 100,
    expectedEuro: 80_000 / 0.3 - 200_000,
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
  const hint = kennzahlenHint(task)
  const isEuro = formula.unit === 'euro'
  const digits = isEuro ? 2 : 1

  if (answer.formulaId !== task.kennzahl) {
    return checkResult(
      false,
      'Noch nicht die passende Formel. Überlege, welche Größen diese Kennzahl ins Verhältnis setzt — ohne die Rechnung schon einzusetzen.',
      '',
      [],
      hint,
    )
  }

  const parsed = parseDecimalInput(answer.valueInput)
  if (parsed === null) {
    return checkResult(
      false,
      isEuro
        ? 'Bitte einen Euro-Betrag eingeben, zum Beispiel 12500 oder 12.500,00.'
        : 'Bitte eine Zahl eingeben, zum Beispiel 40,5 oder 40.5.',
      '',
      [],
      hint,
    )
  }

  if (!withinTolerance(parsed, task.roundedPercent, task.tolerance)) {
    return checkResult(
      false,
      isEuro
        ? 'Noch nicht richtig. Prüfe die eingesetzten Bilanz- und GuV-Größen und runde auf zwei Nachkommastellen (Toleranz ±0,01 €).'
        : 'Noch nicht richtig. Prüfe Zähler und Nenner in der Mini-Bilanz bzw. GuV und runde auf eine Nachkommastelle (Toleranz ±0,1).',
      '',
      [],
      hint,
    )
  }

  if (answer.interpretationId !== task.expectedInterpretationId) {
    return checkResult(
      false,
      'Der Wert stimmt, die Deutung noch nicht. Überlege, was die Kennzahl über Finanzierung, Struktur oder Innenfinanzierung aussagt.',
      '',
      [],
      hint,
    )
  }

  const unitLabel = isEuro ? '€' : '%'
  return checkResult(
    true,
    `Richtig. ${formula.title} = ${formatDecimalDe(task.roundedPercent, digits)} ${unitLabel}. ${task.interpretation}`,
    task.explanation,
    kennzahlenSteps(task),
    hint,
  )
}

export function kennzahlenSteps(task: KennzahlenExercise): string[] {
  const formula = KENNZAHL_FORMULAS[task.kennzahl]
  if (formula.unit === 'euro') {
    return [
      `Formel: ${formula.expression ?? formula.numerator}.`,
      `Ergebnis: ${formatEuroFromCents(Math.round(task.roundedPercent * 100))} €.`,
      task.interpretation,
    ]
  }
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
