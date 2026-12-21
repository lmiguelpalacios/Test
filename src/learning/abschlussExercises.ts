import {
  sameBookingLineSet,
  validateBookingLines,
  type BookingLine,
  type BookingLineInput,
} from '../accounting/booking'
import { omitCompletelyEmptyBookingLines } from '../accounting/emptyBookingLines'
import { chartOfAccounts, getAccountMap } from '../data/chart-of-accounts'
import type { LearningDifficulty } from '../types/learning'
import { EXERCISE_DIFFICULTY_LABELS } from './catalog/types'
import { checkResult, type PracticeCheckResult } from './practiceCheck'
import { formatEuroFromCents } from './practiceNumbers'

/** Safe German difficulty label for Abschluss tasks. */
export function abschlussDifficultyLabel(difficulty: LearningDifficulty): string {
  return EXERCISE_DIFFICULTY_LABELS[difficulty] || 'Mittel'
}

/**
 * Non-spoiling principle hint for unsolved Abschluss tasks.
 * No closing-account numbers, finished bookings, or answer-side Soll/Haben rules.
 */
export function abschlussHint(task: AbschlussExercise): string {
  if (task.kind === 'close_accounts') {
    return 'Denk in zwei Schritten: Welches Konto wird geschlossen, und welches Abschlusskonto nimmt den Schlussbestand auf? Bestandskonten und Erfolgskonten nutzen unterschiedliche Abschlusswege.'
  }
  if (task.kind === 'guv') {
    return 'Trenne Erträge und Aufwendungen, bilde das Ergebnis und überlege erst danach, wie Gewinn oder Verlust ins Eigenkapital übergeht.'
  }
  if (task.kind === 'classify') {
    return 'Aktiva = Anlage- und Umlaufvermögen. Passiva = Eigenkapital und Fremdkapital. Beide Seiten müssen gleich groß sein.'
  }
  if (task.kind === 'equation') {
    return 'Bilanzgleichung: Summe Aktiva = Summe Passiva. Das fehlende Eigenkapital ist die Differenz.'
  }
  return 'Ordne jeden Vorgang der passenden Bilanzveränderung zu (Aktivtausch, Passivtausch, Mehrung oder Minderung).'
}

export const ABSCHLUSS_HUB_PATH = '/ueben/abschluss'

export type AbschlussTopic = 'kontenabschluss' | 'guv' | 'bilanz'

export type BilanzBucket =
  | 'anlagevermoegen'
  | 'umlaufvermoegen'
  | 'eigenkapital'
  | 'fremdkapital'

export type BilanzChangeType =
  | 'aktivtausch'
  | 'passivtausch'
  | 'aktiv_passiv_mehrung'
  | 'aktiv_passiv_minderung'

export const BILANZ_BUCKET_LABELS: Record<BilanzBucket, string> = {
  anlagevermoegen: 'Anlagevermögen',
  umlaufvermoegen: 'Umlaufvermögen',
  eigenkapital: 'Eigenkapital',
  fremdkapital: 'Fremdkapital',
}

export const BILANZ_CHANGE_LABELS: Record<BilanzChangeType, string> = {
  aktivtausch: 'Aktivtausch',
  passivtausch: 'Passivtausch',
  aktiv_passiv_mehrung: 'Aktiv-Passiv-Mehrung',
  aktiv_passiv_minderung: 'Aktiv-Passiv-Minderung',
}

export const ABSCHLUSS_TOPIC_LABELS: Record<AbschlussTopic, string> = {
  kontenabschluss: 'Kontenabschluss',
  guv: 'GuV / Ergebnis',
  bilanz: 'Bilanzierung',
}

interface AbschlussExerciseBase {
  id: string
  title: string
  topic: AbschlussTopic
  difficulty: LearningDifficulty
  prompt: string
  explanation: string
  steps: string[]
  maxPoints: number
  accountNumbers: string[]
}

export interface CloseAccountsExercise extends AbschlussExerciseBase {
  kind: 'close_accounts'
  balances: { accountNumber: string; amountCents: number; side: 'soll' | 'haben' }[]
  expectedLines: BookingLine[]
}

export interface GuvPosition {
  accountNumber: string
  amountCents: number
  group: 'ertrag' | 'aufwand'
}

export interface GuvExercise extends AbschlussExerciseBase {
  kind: 'guv'
  positions: GuvPosition[]
  expectedErtragCents: number
  expectedAufwandCents: number
  expectedResultCents: number
  expectedResultKind: 'gewinn' | 'verlust'
  closing: { soll: string; haben: string; amountCents: number }
}

export interface ClassifyExercise extends AbschlussExerciseBase {
  kind: 'classify'
  positions: { id: string; accountNumber: string; amountCents: number; bucket: BilanzBucket }[]
  expectedAktivaCents: number
  expectedPassivaCents: number
}

export interface EquationExercise extends AbschlussExerciseBase {
  kind: 'equation'
  aktiva: { accountNumber: string; amountCents: number }[]
  passivaKnown: { accountNumber: string; amountCents: number }[]
  missingAccountNumber: string
  expectedMissingCents: number
  expectedSumCents: number
}

export interface ChangeExercise extends AbschlussExerciseBase {
  kind: 'change'
  cases: {
    id: string
    text: string
    expected: BilanzChangeType
    explanation: string
  }[]
}

export type AbschlussExercise =
  | CloseAccountsExercise
  | GuvExercise
  | ClassifyExercise
  | EquationExercise
  | ChangeExercise

export type AbschlussAnswer =
  | { kind: 'close_accounts'; lines: BookingLineInput[] }
  | {
      kind: 'guv'
      assignments: Record<string, 'ertrag' | 'aufwand' | ''>
      ertragCents: number
      aufwandCents: number
      resultCents: number
      resultKind: 'gewinn' | 'verlust' | ''
      closingSoll: string
      closingHaben: string
    }
  | { kind: 'classify'; assignments: Record<string, BilanzBucket | ''> }
  | { kind: 'equation'; missingCents: number; aktivaCents: number; passivaCents: number }
  | { kind: 'change'; answers: Record<string, BilanzChangeType | ''> }

const ACCOUNT_MAP = getAccountMap()

function accountName(number: string): string {
  return ACCOUNT_MAP.get(number)?.name ?? number
}

function line(accountNumber: string, side: 'soll' | 'haben', amountCents: number): BookingLine {
  return { accountNumber, side, amountCents }
}

export const ABSCHLUSS_EXERCISES: AbschlussExercise[] = [
  {
    id: 'ab-01',
    kind: 'close_accounts',
    topic: 'kontenabschluss',
    difficulty: 'leicht',
    title: 'Aktivkonto 280 Bank über 801 abschließen',
    prompt:
      'Das Aktivkonto 280 Bank hat einen Schlussbestand von 18.400,00 €. Schließe das Konto über 801 Schlussbilanz ab. Trage Sollkonto, Habenkonto und Betrag ein.',
    explanation:
      'Aktivkonten schließen im Haben. Der Schlussbestand geht an 801 Schlussbilanz: 801 an 280. Danach ist 280 ausgeglichen.',
    steps: [
      'Schlussbestand 280 Bank: 18.400,00 € im Soll.',
      'Aktivkonto abschließen: Gegenbuchung im Haben von 280.',
      'Buchungssatz: 801 Schlussbilanz 18.400,00 € an 280 Bank 18.400,00 €.',
    ],
    maxPoints: 4,
    accountNumbers: ['280', '801'],
    balances: [{ accountNumber: '280', amountCents: 1_840_000, side: 'soll' }],
    expectedLines: [line('801', 'soll', 1_840_000), line('280', 'haben', 1_840_000)],
  },
  {
    id: 'ab-02',
    kind: 'close_accounts',
    topic: 'kontenabschluss',
    difficulty: 'leicht',
    title: 'Passivkonto 44 Verbindlichkeiten über 801 abschließen',
    prompt:
      'Das Passivkonto 44 Verbindlichkeiten aus Lieferungen und Leistungen hat einen Schlussbestand von 6.250,00 €. Schließe das Konto über 801 Schlussbilanz ab.',
    explanation:
      'Passivkonten schließen im Soll. Der Schlussbestand geht an 801: 44 an 801. Danach ist 44 ausgeglichen.',
    steps: [
      'Schlussbestand 44: 6.250,00 € im Haben.',
      'Passivkonto abschließen: Gegenbuchung im Soll von 44.',
      'Buchungssatz: 44 Verbindlichkeiten 6.250,00 € an 801 Schlussbilanz 6.250,00 €.',
    ],
    maxPoints: 4,
    accountNumbers: ['44', '801'],
    balances: [{ accountNumber: '44', amountCents: 625_000, side: 'haben' }],
    expectedLines: [line('44', 'soll', 625_000), line('801', 'haben', 625_000)],
  },
  {
    id: 'ab-03',
    kind: 'close_accounts',
    topic: 'kontenabschluss',
    difficulty: 'leicht',
    title: 'Aufwandskonto 670 Mieten über 802 abschließen',
    prompt:
      'Auf 670 Mieten, Pachten stehen 2.400,00 € Aufwand. Schließe das Erfolgskonto über 802 G+V ab.',
    explanation:
      'Aufwandskonten stehen im Soll und schließen im Haben. Die GuV übernimmt den Aufwand: 802 an 670.',
    steps: [
      'Aufwand 670: 2.400,00 € im Soll.',
      'Erfolgskonto an 802 G+V abschließen.',
      'Buchungssatz: 802 G+V 2.400,00 € an 670 Mieten, Pachten 2.400,00 €.',
    ],
    maxPoints: 4,
    accountNumbers: ['670', '802'],
    balances: [{ accountNumber: '670', amountCents: 240_000, side: 'soll' }],
    expectedLines: [line('802', 'soll', 240_000), line('670', 'haben', 240_000)],
  },
  {
    id: 'ab-04',
    kind: 'close_accounts',
    topic: 'kontenabschluss',
    difficulty: 'leicht',
    title: 'Ertragskonto 501 über 802 abschließen',
    prompt:
      'Auf 501 Umsatzerlöse für Handelswaren stehen 15.800,00 € Ertrag. Schließe das Erfolgskonto über 802 G+V ab.',
    explanation:
      'Ertragskonten stehen im Haben und schließen im Soll. Die GuV übernimmt den Ertrag: 501 an 802.',
    steps: [
      'Ertrag 501: 15.800,00 € im Haben.',
      'Ertragskonto an 802 G+V abschließen.',
      'Buchungssatz: 501 Umsatzerlöse 15.800,00 € an 802 G+V 15.800,00 €.',
    ],
    maxPoints: 4,
    accountNumbers: ['501', '802'],
    balances: [{ accountNumber: '501', amountCents: 1_580_000, side: 'haben' }],
    expectedLines: [line('501', 'soll', 1_580_000), line('802', 'haben', 1_580_000)],
  },
  {
    id: 'ab-05',
    kind: 'close_accounts',
    topic: 'kontenabschluss',
    difficulty: 'mittel',
    title: 'Bestandskonten gemeinsam über 801 schließen',
    prompt:
      'Schlussbestände: 087 Geschäftsausstattung 12.000,00 €, 280 Bank 8.500,00 €, 282 Kasse 500,00 €, 300 Eigenkapital 14.000,00 €, 44 Verbindlichkeiten 7.000,00 €. Schließe alle fünf Bestandskonten über 801 Schlussbilanz. Aktiva und Passiva betragen jeweils 21.000,00 €.',
    explanation:
      'Aktivkonten schließen mit 801 an Aktivkonto, Passivkonten mit Passivkonto an 801. Die Summe der Aktivseite 21.000,00 € entspricht der Passivseite 21.000,00 €.',
    steps: [
      'Aktiva: 12.000,00 + 8.500,00 + 500,00 = 21.000,00 €.',
      'Passiva: 14.000,00 + 7.000,00 = 21.000,00 €.',
      '801 an 087 12.000,00 €; 801 an 280 8.500,00 €; 801 an 282 500,00 €.',
      '300 an 801 14.000,00 €; 44 an 801 7.000,00 €.',
    ],
    maxPoints: 4,
    accountNumbers: ['087', '280', '282', '300', '44', '801'],
    balances: [
      { accountNumber: '087', amountCents: 1_200_000, side: 'soll' },
      { accountNumber: '280', amountCents: 850_000, side: 'soll' },
      { accountNumber: '282', amountCents: 50_000, side: 'soll' },
      { accountNumber: '300', amountCents: 1_400_000, side: 'haben' },
      { accountNumber: '44', amountCents: 700_000, side: 'haben' },
    ],
    expectedLines: [
      line('801', 'soll', 1_200_000),
      line('087', 'haben', 1_200_000),
      line('801', 'soll', 850_000),
      line('280', 'haben', 850_000),
      line('801', 'soll', 50_000),
      line('282', 'haben', 50_000),
      line('300', 'soll', 1_400_000),
      line('801', 'haben', 1_400_000),
      line('44', 'soll', 700_000),
      line('801', 'haben', 700_000),
    ],
  },
  {
    id: 'ab-06',
    kind: 'guv',
    topic: 'guv',
    difficulty: 'mittel',
    title: 'GuV mit Jahresüberschuss und Abschluss an 300',
    prompt:
      'Erfolgskonten: 501 Umsatzerlöse 20.000,00 €, 571 Zinserträge 500,00 €, 670 Mieten 3.000,00 €, 680 Büromaterial 1.000,00 €. Ordne Ertrag oder Aufwand zu, ermittle Summen und Jahresüberschuss und nenne den Abschluss der GuV an das Eigenkapital.',
    explanation:
      'Erträge 20.500,00 € minus Aufwendungen 4.000,00 € ergeben einen Jahresüberschuss von 16.500,00 €. Der Gewinn erhöht das Eigenkapital: 802 an 300.',
    steps: [
      'Erträge: 501 20.000,00 € + 571 500,00 € = 20.500,00 €.',
      'Aufwendungen: 670 3.000,00 € + 680 1.000,00 € = 4.000,00 €.',
      'Jahresüberschuss: 20.500,00 − 4.000,00 = 16.500,00 €.',
      'Gewinnabschluss: 802 G+V 16.500,00 € an 300 Eigenkapital 16.500,00 €.',
    ],
    maxPoints: 4,
    accountNumbers: ['501', '571', '670', '680', '802', '300'],
    positions: [
      { accountNumber: '501', amountCents: 2_000_000, group: 'ertrag' },
      { accountNumber: '571', amountCents: 50_000, group: 'ertrag' },
      { accountNumber: '670', amountCents: 300_000, group: 'aufwand' },
      { accountNumber: '680', amountCents: 100_000, group: 'aufwand' },
    ],
    expectedErtragCents: 2_050_000,
    expectedAufwandCents: 400_000,
    expectedResultCents: 1_650_000,
    expectedResultKind: 'gewinn',
    closing: { soll: '802', haben: '300', amountCents: 1_650_000 },
  },
  {
    id: 'ab-07',
    kind: 'guv',
    topic: 'guv',
    difficulty: 'mittel',
    title: 'GuV mit Jahresfehlbetrag und Abschluss über 300',
    prompt:
      'Erfolgskonten: 501 Umsatzerlöse 8.000,00 €, 608 Handelswaren 6.500,00 €, 670 Mieten 2.000,00 €, 751 Zinsaufwendungen 500,00 €. Ordne die Konten, ermittle den Jahresfehlbetrag und den Abschluss der GuV.',
    explanation:
      'Aufwendungen 9.000,00 € übersteigen die Erträge 8.000,00 €. Der Jahresfehlbetrag 1.000,00 € mindert das Eigenkapital: 300 an 802.',
    steps: [
      'Erträge: 501 8.000,00 €.',
      'Aufwendungen: 6.500,00 + 2.000,00 + 500,00 = 9.000,00 €.',
      'Jahresfehlbetrag: 9.000,00 − 8.000,00 = 1.000,00 €.',
      'Verlustabschluss: 300 Eigenkapital 1.000,00 € an 802 G+V 1.000,00 €.',
    ],
    maxPoints: 4,
    accountNumbers: ['501', '608', '670', '751', '802', '300'],
    positions: [
      { accountNumber: '501', amountCents: 800_000, group: 'ertrag' },
      { accountNumber: '608', amountCents: 650_000, group: 'aufwand' },
      { accountNumber: '670', amountCents: 200_000, group: 'aufwand' },
      { accountNumber: '751', amountCents: 50_000, group: 'aufwand' },
    ],
    expectedErtragCents: 800_000,
    expectedAufwandCents: 900_000,
    expectedResultCents: 100_000,
    expectedResultKind: 'verlust',
    closing: { soll: '300', haben: '802', amountCents: 100_000 },
  },
  {
    id: 'ab-08',
    kind: 'close_accounts',
    topic: 'kontenabschluss',
    difficulty: 'schwer',
    title: 'Erfolgskonten schließen und Gewinn an 300 buchen',
    prompt:
      'Schließe 501 12.000,00 €, 670 1.200,00 € und 650 800,00 € über 802 ab. Der Gewinn beträgt 10.000,00 €. Buche auch den Abschluss der GuV an 300 Eigenkapital.',
    explanation:
      'Erträge gehen an 802, Aufwendungen kommen von 802. 12.000,00 − 1.200,00 − 800,00 = 10.000,00 € Gewinn. Abschluss: 802 an 300.',
    steps: [
      '501 an 802 12.000,00 €.',
      '802 an 670 1.200,00 €; 802 an 650 800,00 €.',
      'Gewinn: 12.000,00 − 2.000,00 = 10.000,00 €.',
      '802 an 300 10.000,00 €.',
    ],
    maxPoints: 4,
    accountNumbers: ['501', '670', '650', '802', '300'],
    balances: [
      { accountNumber: '501', amountCents: 1_200_000, side: 'haben' },
      { accountNumber: '670', amountCents: 120_000, side: 'soll' },
      { accountNumber: '650', amountCents: 80_000, side: 'soll' },
    ],
    expectedLines: [
      line('501', 'soll', 1_200_000),
      line('802', 'haben', 1_200_000),
      line('802', 'soll', 120_000),
      line('670', 'haben', 120_000),
      line('802', 'soll', 80_000),
      line('650', 'haben', 80_000),
      line('802', 'soll', 1_000_000),
      line('300', 'haben', 1_000_000),
    ],
  },
  {
    id: 'ab-09',
    kind: 'classify',
    topic: 'bilanz',
    difficulty: 'leicht',
    title: 'Bilanzpositionen in die vier Gruppen einordnen',
    prompt:
      'Ordne jede Position zu: 087 Geschäftsausstattung 9.000,00 €, 221 Handelswaren 4.000,00 €, 240 Forderungen 2.500,00 €, 280 Bank 6.000,00 €, 300 Eigenkapital 12.000,00 €, 44 Verbindlichkeiten 9.500,00 €. Prüfe danach Aktiva = Passiva.',
    explanation:
      '087 gehört zum Anlagevermögen, 221/240/280 zum Umlaufvermögen. 300 ist Eigenkapital, 44 ist Fremdkapital. Aktiva 21.500,00 € = Passiva 21.500,00 €.',
    steps: [
      'Anlagevermögen: 087 9.000,00 €.',
      'Umlaufvermögen: 4.000,00 + 2.500,00 + 6.000,00 = 12.500,00 €.',
      'Aktiva: 9.000,00 + 12.500,00 = 21.500,00 €.',
      'Passiva: 12.000,00 Eigenkapital + 9.500,00 Fremdkapital = 21.500,00 €.',
    ],
    maxPoints: 4,
    accountNumbers: ['087', '221', '240', '280', '300', '44'],
    positions: [
      { id: 'p1', accountNumber: '087', amountCents: 900_000, bucket: 'anlagevermoegen' },
      { id: 'p2', accountNumber: '221', amountCents: 400_000, bucket: 'umlaufvermoegen' },
      { id: 'p3', accountNumber: '240', amountCents: 250_000, bucket: 'umlaufvermoegen' },
      { id: 'p4', accountNumber: '280', amountCents: 600_000, bucket: 'umlaufvermoegen' },
      { id: 'p5', accountNumber: '300', amountCents: 1_200_000, bucket: 'eigenkapital' },
      { id: 'p6', accountNumber: '44', amountCents: 950_000, bucket: 'fremdkapital' },
    ],
    expectedAktivaCents: 2_150_000,
    expectedPassivaCents: 2_150_000,
  },
  {
    id: 'ab-10',
    kind: 'equation',
    topic: 'bilanz',
    difficulty: 'mittel',
    title: 'Fehlendes Eigenkapital über die Bilanzgleichung',
    prompt:
      'Aktiva: 087 Geschäftsausstattung 25.000,00 € und 280 Bank 10.000,00 €. Passiva: 44 Verbindlichkeiten 8.000,00 €. Das Eigenkapital 300 fehlt. Berechne 300 und die Bilanzsumme. Aktiva müssen gleich Passiva sein.',
    explanation:
      'Bilanzsumme Aktiva = 35.000,00 €. Eigenkapital = Aktiva − Schulden = 35.000,00 − 8.000,00 = 27.000,00 €. Passiva = 27.000,00 + 8.000,00 = 35.000,00 €.',
    steps: [
      'Summe Aktiva: 25.000,00 + 10.000,00 = 35.000,00 €.',
      'Eigenkapital 300: 35.000,00 − 8.000,00 = 27.000,00 €.',
      'Summe Passiva: 27.000,00 + 8.000,00 = 35.000,00 €.',
      'Bilanzgleichung: 35.000,00 € = 35.000,00 €.',
    ],
    maxPoints: 4,
    accountNumbers: ['087', '280', '300', '44'],
    aktiva: [
      { accountNumber: '087', amountCents: 2_500_000 },
      { accountNumber: '280', amountCents: 1_000_000 },
    ],
    passivaKnown: [{ accountNumber: '44', amountCents: 800_000 }],
    missingAccountNumber: '300',
    expectedMissingCents: 2_700_000,
    expectedSumCents: 3_500_000,
  },
  {
    id: 'ab-11',
    kind: 'change',
    topic: 'bilanz',
    difficulty: 'mittel',
    title: 'Vier Bilanzveränderungen unterscheiden',
    prompt:
      'Bestimme für jeden Geschäftsvorfall die Bilanzveränderung: Aktivtausch, Passivtausch, Aktiv-Passiv-Mehrung oder Aktiv-Passiv-Minderung.',
    explanation:
      'Aktivtausch ändert nur die Aktivseite, Passivtausch nur die Passivseite. Mehrung und Minderung verändern beide Seiten um denselben Betrag.',
    steps: [
      'Forderung auf Bank: 280 steigt, 240 sinkt → Aktivtausch.',
      'Verbindlichkeit wird zum Bankdarlehen: 42 steigt, 44 sinkt → Passivtausch.',
      'Geschäftsausstattung auf Ziel: 087 steigt, 44 steigt → Aktiv-Passiv-Mehrung.',
      'Lieferant per Bank bezahlt: 280 sinkt, 44 sinkt → Aktiv-Passiv-Minderung.',
    ],
    maxPoints: 4,
    accountNumbers: ['280', '240', '42', '44', '087'],
    cases: [
      {
        id: 'c1',
        text: 'Ein Kunde überweist 2.380,00 € auf 280 Bank und gleicht damit 240 Forderungen aus.',
        expected: 'aktivtausch',
        explanation: 'Zwei Aktivkonten tauschen den Betrag: Bank steigt, Forderungen sinken.',
      },
      {
        id: 'c2',
        text: 'Eine Lieferantenverbindlichkeit von 5.000,00 € auf 44 wird in ein Darlehen auf 42 Verbindlichkeiten gegenüber Kreditinstituten umgewandelt.',
        expected: 'passivtausch',
        explanation: 'Zwei Passivkonten tauschen den Betrag: 42 steigt, 44 sinkt.',
      },
      {
        id: 'c3',
        text: 'Geschäftsausstattung 087 wird für 3.000,00 € auf Ziel gekauft. 44 Verbindlichkeiten steigen.',
        expected: 'aktiv_passiv_mehrung',
        explanation: 'Anlagevermögen und Fremdkapital steigen um denselben Betrag.',
      },
      {
        id: 'c4',
        text: 'Eine Lieferantenrechnung über 1.500,00 € wird per 280 Bank bezahlt.',
        expected: 'aktiv_passiv_minderung',
        explanation: 'Bank und Verbindlichkeiten sinken um denselben Betrag.',
      },
    ],
  },
  {
    id: 'ab-12',
    kind: 'close_accounts',
    topic: 'kontenabschluss',
    difficulty: 'schwer',
    title: 'Verlustjahr: Erfolgskonten, GuV und Bestandskonten schließen',
    prompt:
      'Vor dem Abschluss: 280 Bank 11.500,00 €, 300 Eigenkapital 11.000,00 €, 44 Verbindlichkeiten 2.000,00 €, 501 Umsatzerlöse 4.000,00 €, 670 Mieten 5.500,00 €. Schließe zuerst die Erfolgskonten über 802, übernimm den Jahresfehlbetrag auf 300 und schließe danach die Bestandskonten über 801. Nach dem Verlust beträgt das Eigenkapital 9.500,00 €. Die Schlussbilanz muss 11.500,00 € = 11.500,00 € ergeben.',
    explanation:
      'Aufwand 5.500,00 € minus Ertrag 4.000,00 € ergibt 1.500,00 € Verlust. 300 an 802 mindert das Eigenkapital auf 9.500,00 €. Danach: 801 an 280 11.500,00 €, 300 an 801 9.500,00 €, 44 an 801 2.000,00 €.',
    steps: [
      '501 an 802 4.000,00 €; 802 an 670 5.500,00 €.',
      'Verlust 1.500,00 €: 300 an 802.',
      'Neues Eigenkapital: 11.000,00 − 1.500,00 = 9.500,00 €.',
      '801 an 280 11.500,00 €; 300 an 801 9.500,00 €; 44 an 801 2.000,00 €.',
      'Bilanzgleichung nach Verlust: 11.500,00 = 9.500,00 + 2.000,00.',
    ],
    maxPoints: 4,
    accountNumbers: ['501', '670', '802', '300', '280', '44', '801'],
    balances: [
      { accountNumber: '280', amountCents: 1_150_000, side: 'soll' },
      { accountNumber: '300', amountCents: 1_100_000, side: 'haben' },
      { accountNumber: '44', amountCents: 200_000, side: 'haben' },
      { accountNumber: '501', amountCents: 400_000, side: 'haben' },
      { accountNumber: '670', amountCents: 550_000, side: 'soll' },
    ],
    expectedLines: [
      line('501', 'soll', 400_000),
      line('802', 'haben', 400_000),
      line('802', 'soll', 550_000),
      line('670', 'haben', 550_000),
      line('300', 'soll', 150_000),
      line('802', 'haben', 150_000),
      line('801', 'soll', 1_150_000),
      line('280', 'haben', 1_150_000),
      line('300', 'soll', 950_000),
      line('801', 'haben', 950_000),
      line('44', 'soll', 200_000),
      line('801', 'haben', 200_000),
    ],
  },
]

export function getAbschlussExercise(id: string): AbschlussExercise | undefined {
  return ABSCHLUSS_EXERCISES.find((task) => task.id === id)
}

export function abschlussExercisePath(id: string): string {
  return `${ABSCHLUSS_HUB_PATH}/${id}`
}

export function emptyAbschlussAnswer(task: AbschlussExercise): AbschlussAnswer {
  if (task.kind === 'close_accounts') return { kind: 'close_accounts', lines: [] }
  if (task.kind === 'guv') {
    return {
      kind: 'guv',
      assignments: Object.fromEntries(task.positions.map((item) => [item.accountNumber, ''])),
      ertragCents: 0,
      aufwandCents: 0,
      resultCents: 0,
      resultKind: '',
      closingSoll: '',
      closingHaben: '',
    }
  }
  if (task.kind === 'classify') {
    return {
      kind: 'classify',
      assignments: Object.fromEntries(task.positions.map((item) => [item.id, ''])),
    }
  }
  if (task.kind === 'equation') {
    return { kind: 'equation', missingCents: 0, aktivaCents: 0, passivaCents: 0 }
  }
  return {
    kind: 'change',
    answers: Object.fromEntries(task.cases.map((item) => [item.id, ''])),
  }
}

export function evaluateAbschlussExercise(
  task: AbschlussExercise,
  answer: AbschlussAnswer,
): PracticeCheckResult {
  if (task.kind === 'close_accounts' && answer.kind === 'close_accounts') {
    return evaluateCloseAccounts(task, answer.lines)
  }
  if (task.kind === 'guv' && answer.kind === 'guv') {
    return evaluateGuv(task, answer)
  }
  if (task.kind === 'classify' && answer.kind === 'classify') {
    return evaluateClassify(task, answer.assignments)
  }
  if (task.kind === 'equation' && answer.kind === 'equation') {
    return evaluateEquation(task, answer)
  }
  if (task.kind === 'change' && answer.kind === 'change') {
    return evaluateChange(task, answer.answers)
  }
  return checkResult(
    false,
    'Die Antwort passt nicht zum Aufgabentyp. Bitte die Aufgabe neu laden.',
    task.explanation,
    task.steps,
    abschlussHint(task),
  )
}

function evaluateCloseAccounts(
  task: CloseAccountsExercise,
  lines: BookingLineInput[],
): PracticeCheckResult {
  const hint = abschlussHint(task)
  const compactLines = omitCompletelyEmptyBookingLines(lines)
  const booking = validateBookingLines(compactLines, chartOfAccounts)
  if (!booking.ok) {
    return checkResult(
      false,
      booking.issues[0]?.message ??
        'Die Buchungszeilen sind unvollständig. Jede Zeile braucht ein Schulkonto, eine Seite und einen Betrag.',
      task.explanation,
      task.steps,
      hint,
    )
  }
  const match = sameBookingLineSet(booking.bookingLines, task.expectedLines)
  if (match) {
    return checkResult(
      true,
      'Richtig. Soll und Haben sind ausgeglichen und die Abschlussbuchungen stimmen.',
      task.explanation,
      task.steps,
      hint,
    )
  }
  return checkResult(
    false,
    'Noch nicht richtig. Prüfe Konten, Beträge und die Abschlussrichtung. Bestandskonten und Erfolgskonten folgen unterschiedlichen Abschlusswegen.',
    task.explanation,
    task.steps,
    hint,
  )
}

function evaluateGuv(
  task: GuvExercise,
  answer: Extract<AbschlussAnswer, { kind: 'guv' }>,
): PracticeCheckResult {
  const hint = abschlussHint(task)
  const wrongAssign = task.positions.filter(
    (position) => answer.assignments[position.accountNumber] !== position.group,
  )
  if (wrongAssign.length > 0) {
    const first = wrongAssign[0]!
    return checkResult(
      false,
      `${first.accountNumber} ${accountName(first.accountNumber)} ist ${
        first.group === 'ertrag' ? 'ein Ertragskonto' : 'ein Aufwandskonto'
      }.`,
      task.explanation,
      task.steps,
      hint,
    )
  }
  if (answer.ertragCents !== task.expectedErtragCents) {
    return checkResult(
      false,
      'Die Summe der Erträge stimmt noch nicht. Addiere alle Ertragskonten.',
      task.explanation,
      task.steps,
      hint,
    )
  }
  if (answer.aufwandCents !== task.expectedAufwandCents) {
    return checkResult(
      false,
      'Die Summe der Aufwendungen stimmt noch nicht. Addiere alle Aufwandskonten.',
      task.explanation,
      task.steps,
      hint,
    )
  }
  if (answer.resultKind !== task.expectedResultKind) {
    return checkResult(
      false,
      'Prüfe, ob Erträge oder Aufwendungen höher sind — daraus folgt Gewinn oder Verlust.',
      task.explanation,
      task.steps,
      hint,
    )
  }
  if (answer.resultCents !== task.expectedResultCents) {
    return checkResult(
      false,
      'Der Ergebnisbetrag stimmt noch nicht. Ergebnis = |Erträge − Aufwendungen|.',
      task.explanation,
      task.steps,
      hint,
    )
  }
  if (
    answer.closingSoll !== task.closing.soll ||
    answer.closingHaben !== task.closing.haben
  ) {
    return checkResult(
      false,
      'Prüfe die Abschlussrichtung: Gewinn erhöht das Eigenkapital, Verlust mindert es — Soll und Haben entsprechend tauschen.',
      task.explanation,
      task.steps,
      hint,
    )
  }
  return checkResult(
    true,
    'Richtig. GuV, Ergebnis und Abschlussbuchung stimmen.',
    task.explanation,
    task.steps,
    hint,
  )
}

function evaluateClassify(
  task: ClassifyExercise,
  assignments: Record<string, BilanzBucket | ''>,
): PracticeCheckResult {
  const hint = abschlussHint(task)
  const wrong = task.positions.filter((position) => assignments[position.id] !== position.bucket)
  if (wrong.length > 0) {
    const first = wrong[0]!
    return checkResult(
      false,
      `${first.accountNumber} ${accountName(first.accountNumber)} ist noch falsch zugeordnet. Prüfe Anlage-/Umlaufvermögen bzw. Eigen-/Fremdkapital.`,
      task.explanation,
      task.steps,
      hint,
    )
  }
  return checkResult(
    true,
    `Richtig. Aktiva ${formatEuroFromCents(task.expectedAktivaCents)} € = Passiva ${formatEuroFromCents(task.expectedPassivaCents)} €.`,
    task.explanation,
    task.steps,
    hint,
  )
}

function evaluateEquation(
  task: EquationExercise,
  answer: Extract<AbschlussAnswer, { kind: 'equation' }>,
): PracticeCheckResult {
  const hint = abschlussHint(task)
  if (answer.missingCents !== task.expectedMissingCents) {
    return checkResult(
      false,
      'Das fehlende Eigenkapital ergibt sich aus Aktiva minus bekannte Passiva.',
      task.explanation,
      task.steps,
      hint,
    )
  }
  if (answer.aktivaCents !== task.expectedSumCents || answer.passivaCents !== task.expectedSumCents) {
    return checkResult(
      false,
      'Beide Bilanzseiten müssen denselben Betrag zeigen (Aktiva = Passiva).',
      task.explanation,
      task.steps,
      hint,
    )
  }
  return checkResult(
    true,
    'Richtig. Die Bilanzgleichung Aktiva = Passiva ist erfüllt.',
    task.explanation,
    task.steps,
    hint,
  )
}

function evaluateChange(
  task: ChangeExercise,
  answers: Record<string, BilanzChangeType | ''>,
): PracticeCheckResult {
  const hint = abschlussHint(task)
  const wrong = task.cases.filter((item) => answers[item.id] !== item.expected)
  if (wrong.length > 0) {
    return checkResult(
      false,
      'Mindestens eine Bilanzveränderung ist noch falsch. Prüfe, welche Kontenseiten steigen oder sinken.',
      task.explanation,
      task.steps,
      hint,
    )
  }
  return checkResult(
    true,
    'Richtig. Alle vier Bilanzveränderungen sind zutreffend zugeordnet.',
    task.explanation,
    task.steps,
    hint,
  )
}

export function unknownAbschlussAccounts(task: AbschlussExercise): string[] {
  const known = new Set(chartOfAccounts.map((account) => account.number))
  return task.accountNumbers.filter((number) => !known.has(number))
}

export function closeAccountsAreBalanced(task: CloseAccountsExercise): boolean {
  const soll = task.expectedLines
    .filter((item) => item.side === 'soll')
    .reduce((sum, item) => sum + item.amountCents, 0)
  const haben = task.expectedLines
    .filter((item) => item.side === 'haben')
    .reduce((sum, item) => sum + item.amountCents, 0)
  return soll === haben && soll > 0
}

export function classifySums(task: ClassifyExercise): { aktiva: number; passiva: number } {
  const aktiva = task.positions
    .filter((item) => item.bucket === 'anlagevermoegen' || item.bucket === 'umlaufvermoegen')
    .reduce((sum, item) => sum + item.amountCents, 0)
  const passiva = task.positions
    .filter((item) => item.bucket === 'eigenkapital' || item.bucket === 'fremdkapital')
    .reduce((sum, item) => sum + item.amountCents, 0)
  return { aktiva, passiva }
}

export function guvResult(task: GuvExercise): {
  ertrag: number
  aufwand: number
  result: number
  kind: 'gewinn' | 'verlust'
} {
  const ertrag = task.positions
    .filter((item) => item.group === 'ertrag')
    .reduce((sum, item) => sum + item.amountCents, 0)
  const aufwand = task.positions
    .filter((item) => item.group === 'aufwand')
    .reduce((sum, item) => sum + item.amountCents, 0)
  const delta = ertrag - aufwand
  return {
    ertrag,
    aufwand,
    result: Math.abs(delta),
    kind: delta >= 0 ? 'gewinn' : 'verlust',
  }
}
