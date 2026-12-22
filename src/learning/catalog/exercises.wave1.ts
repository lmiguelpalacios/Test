import type { BookingLine } from '../../accounting/booking'
import type { CatalogExercise, ExpectedChoice, ExpectedNumeric } from './types'

function line(accountNumber: string, side: 'soll' | 'haben', amountCents: number): BookingLine {
  return { accountNumber, side, amountCents }
}

function booking(
  partial: Omit<CatalogExercise, 'expectedLines' | 'expectedNumeric' | 'expectedChoice'> & {
    expectedLines: BookingLine[]
  },
): CatalogExercise {
  return { ...partial, expectedLines: partial.expectedLines }
}

function numeric(
  partial: Omit<CatalogExercise, 'expectedLines' | 'expectedNumeric' | 'expectedChoice'> & {
    expectedNumeric: ExpectedNumeric
  },
): CatalogExercise {
  return { ...partial, expectedLines: [], expectedNumeric: partial.expectedNumeric }
}

function choice(
  partial: Omit<CatalogExercise, 'expectedLines' | 'expectedNumeric' | 'expectedChoice'> & {
    expectedChoice: ExpectedChoice
  },
): CatalogExercise {
  return { ...partial, expectedLines: [], expectedChoice: partial.expectedChoice }
}

/**
 * Originäre key-ready Aufgaben für Kapitel G (Jahresabschluss AG / Bewertungen).
 * Bestehende no-solution-/contradictory-IDs bleiben unberührt.
 */
export const WAVE1_CATALOG_EXERCISES: CatalogExercise[] = [
  // ——— degressiv-gwg ———
  numeric({
    id: 'ex-d-09',
    themeId: 'degressiv-gwg',
    title: 'Degressive AfA Jahr 1 (Rheinwerk AG)',
    difficulty: 'leicht',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Rheinwerk AG kauft am 02.01. eine Fertigungsmaschine (Konto 071) für 48.000,00 € Anschaffungskosten. Nutzungsdauer 8 Jahre, degressive AfA 25 % vom Restbuchwert. Wie hoch ist die AfA im ersten Jahr in Euro?',
    explanation:
      'Degressiv: 48.000,00 € × 25 % = 12.000,00 €. Die lineare Jahres-AfA wäre 48.000 / 8 = 6.000,00 € — degressiv liegt höher.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · degressive AfA',
    relevantAccounts: ['650', '071'],
    expectedNumeric: { value: 12_000, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  booking({
    id: 'ex-d-10',
    themeId: 'degressiv-gwg',
    title: 'Buchung degressive AfA Jahr 1',
    difficulty: 'leicht',
    exerciseType: 'booking',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Dieselbe Maschine der Rheinwerk AG: degressive AfA Jahr 1 = 12.000,00 €. Buche die direkte Abschreibung.',
    explanation: '650 Abschreibungen auf Sachanlagen an 071 Maschinen 12.000,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · degressive AfA',
    relevantAccounts: ['650', '071'],
    expectedLines: [line('650', 'soll', 1_200_000), line('071', 'haben', 1_200_000)],
  }),
  numeric({
    id: 'ex-d-11',
    themeId: 'degressiv-gwg',
    title: 'Optimaler Wechsel degressiv → linear',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Maschine AK 40.000,00 €, ND 5 Jahre, degressiv 30 %. Restbuchwerte nach Jahr 1: 28.000; nach Jahr 2: 19.600; nach Jahr 3: 13.720. Ab welchem Jahr (1–5) ist der Wechsel auf linear vorteilhaft? Gib die Jahresnummer an.',
    explanation:
      'Linearer Restbetrag = Restbuchwert / Restnutzungsdauer. Jahr 1: deg 12.000 > lin 8.000. Jahr 2: deg 8.400 > lin 7.000. Jahr 3: deg 5.880 < lin 6.533,33 → Wechsel ab Jahr 3.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Wechselregel',
    relevantAccounts: ['650', '071'],
    expectedNumeric: { value: 3, unit: 'Jahre', tolerance: 0, decimals: 0 },
  }),
  booking({
    id: 'ex-d-12',
    themeId: 'degressiv-gwg',
    title: 'GWG Sofortabschreibung 620 €',
    difficulty: 'mittel',
    exerciseType: 'booking',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Die Nordlicht GmbH kauft am 15.03. einen Drucker netto 620,00 € (ohne USt in dieser Aufgabe) und aktiviert ihn als GWG auf 089. Noch am selben Tag wird die Sofortabschreibung gebucht. Buche nur die Abschreibung.',
    explanation:
      'Im Intervall über 250,00 € bis 800,00 € netto ist die Sofortabschreibung zulässig: 654 an 089 über 620,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · GWG',
    relevantAccounts: ['654', '089'],
    expectedLines: [line('654', 'soll', 62_000), line('089', 'haben', 62_000)],
  }),
  numeric({
    id: 'ex-d-13',
    themeId: 'degressiv-gwg',
    title: 'Sammelposten Jahres-AfA',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Sammelposten GWG der Helvetia AG: Zugang 01.07. mit 4.500,00 € (netto). Poolabschreibung 20 % p. a. über fünf Jahre, auch im Zugangsjahr voll. Wie hoch ist die Abschreibung im Zugangsjahr in Euro?',
    explanation:
      'Beim Sammelposten entfällt die Pro-rata-temporis-Regel: 4.500,00 € × 20 % = 900,00 € im Zugangsjahr.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Sammelposten',
    relevantAccounts: ['654', '089'],
    expectedNumeric: { value: 900, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  choice({
    id: 'ex-d-14',
    themeId: 'degressiv-gwg',
    title: 'GWG-Grenzen zuordnen',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Welches Verfahren gilt für ein selbstständig nutzbares Wirtschaftsgut mit Anschaffungskosten netto 180,00 € (ohne USt)?',
    explanation:
      'Unter 250,00 € netto darf sofort als Aufwand gebucht werden (z. B. Büromaterial 680), ohne Aktivierung als GWG.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · GWG-Grenzen',
    relevantAccounts: ['680'],
    expectedChoice: {
      correctOptionId: 'sofort',
      options: [
        { id: 'sofort', label: 'Sofortiger Aufwand ohne Aktivierung als GWG' },
        { id: 'gwg', label: 'Pflicht zur Sofortabschreibung über Konto 089/654' },
        { id: 'pool', label: 'Pflicht zum Sammelposten über fünf Jahre' },
        { id: 'linear', label: 'Nur lineare AfA über die betriebsgewöhnliche Nutzungsdauer' },
      ],
    },
  }),

  // ——— vorratsbewertung ———
  numeric({
    id: 'ex-v-07',
    themeId: 'vorratsbewertung',
    title: 'Gewogener Durchschnitt Endbestand',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Handelswaren der Alster KG: Anfangsbestand 200 Stück à 12,00 €; Zugang 300 Stück à 14,00 €; Abgang 350 Stück. Bewerte den Endbestand (Stück × gewogener Durchschnittspreis) in Euro.',
    explanation:
      'Wertzugang = 200×12 + 300×14 = 6.600 € bei 500 Stück → 13,20 €/Stück. Endbestand 150 Stück × 13,20 = 1.980,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Durchschnitt',
    relevantAccounts: ['221'],
    expectedNumeric: { value: 1_980, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-v-08',
    themeId: 'vorratsbewertung',
    title: 'FIFO-Endbestand',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Dieselben Mengen: AB 200 à 12,00 €, Zugang 300 à 14,00 €, Abgang 350 Stück. FIFO-Endbestand in Euro?',
    explanation:
      'FIFO: zuerst die alten 200 Stück und 150 der neuen. Endbestand = 150 × 14,00 = 2.100,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · FIFO',
    relevantAccounts: ['221'],
    expectedNumeric: { value: 2_100, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-v-09',
    themeId: 'vorratsbewertung',
    title: 'LIFO-Endbestand',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Dieselben Mengen: AB 200 à 12,00 €, Zugang 300 à 14,00 €, Abgang 350 Stück. LIFO-Endbestand in Euro?',
    explanation:
      'LIFO: Abgang trifft zuerst die 300 neuen und 50 der alten. Endbestand = 150 × 12,00 = 1.800,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · LIFO',
    relevantAccounts: ['221'],
    expectedNumeric: { value: 1_800, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  booking({
    id: 'ex-v-10',
    themeId: 'vorratsbewertung',
    title: 'Niederstwertabschreibung Handelswaren',
    difficulty: 'mittel',
    exerciseType: 'booking',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Buchwert Handelswaren 221 = 28.400,00 €. Börsenpreis am Bilanzstichtag 25.900,00 €. Buche die Abschreibung nach strengem Niederstwertprinzip.',
    explanation:
      'Differenz 2.500,00 €: 653 Abschreibungen auf UV an 221 Handelswaren.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Niederstwert UV',
    relevantAccounts: ['653', '221'],
    expectedLines: [line('653', 'soll', 250_000), line('221', 'haben', 250_000)],
  }),
  booking({
    id: 'ex-v-11',
    themeId: 'vorratsbewertung',
    title: 'Bestandsmehrung fertige Erzeugnisse',
    difficulty: 'leicht',
    exerciseType: 'booking',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Inventur fertige Erzeugnisse 220: Schlussbestand 9.600,00 €, Anfangsbestand 7.100,00 €. Buche die Bestandsmehrung.',
    explanation: 'Mehrung 2.500,00 €: 220 an 522 Bestandsveränderungen an fertigen Erzeugnissen.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Bestandsveränderung',
    relevantAccounts: ['220', '522'],
    expectedLines: [line('220', 'soll', 250_000), line('522', 'haben', 250_000)],
  }),
  choice({
    id: 'ex-v-12',
    themeId: 'vorratsbewertung',
    title: 'Strenges Niederstwertprinzip',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: 'Was verlangt das strenge Niederstwertprinzip im Umlaufvermögen?',
    explanation:
      'Im UV sind Abschreibungen auf den niedrigeren beizulegenden Wert Pflicht (streng). Zuschreibungen nur im Rahmen des Wertaufholungsgebots bis max. zu den AK/HK.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Niederstwert',
    relevantAccounts: ['221', '653'],
    expectedChoice: {
      correctOptionId: 'pflicht',
      options: [
        {
          id: 'pflicht',
          label: 'Abschreibung auf den niedrigeren Stichtagswert ist Pflicht',
        },
        {
          id: 'wahl',
          label: 'Abschreibung ist stets nur ein Wahlrecht',
        },
        {
          id: 'hoechst',
          label: 'Es gilt das Höchstwertprinzip wie bei Verbindlichkeiten',
        },
        {
          id: 'ignore',
          label: 'Marktpreise am Stichtag dürfen nie berücksichtigt werden',
        },
      ],
    },
  }),

  // ——— wertberichtigung ———
  booking({
    id: 'ex-wb-09',
    themeId: 'wertberichtigung',
    title: 'Umbuchung zweifelhafte Forderung',
    difficulty: 'leicht',
    exerciseType: 'booking',
    vatMode: 'mit',
    amountKind: 'brutto',
    validationStatus: 'key-ready',
    prompt:
      'Forderung an die Mira OHG 7.140,00 € brutto (davon 19 % USt) wird zweifelhaft. Buche die Umbuchung auf zweifelhafte Forderungen.',
    explanation: '241 Zweifelhafte Forderungen an 240 Forderungen a. LL. 7.140,00 € (Bruttobetrag).',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · EWB',
    relevantAccounts: ['241', '240'],
    expectedLines: [line('241', 'soll', 714_000), line('240', 'haben', 714_000)],
  }),
  booking({
    id: 'ex-wb-10',
    themeId: 'wertberichtigung',
    title: 'Einstellung EWB',
    difficulty: 'mittel',
    exerciseType: 'booking',
    vatMode: 'mit',
    amountKind: 'netto',
    validationStatus: 'key-ready',
    prompt:
      'Erwarteter Ausfall auf die zweifelhafte Forderung Mira OHG: 40 % vom Netto 6.000,00 €. Buche die erstmalige Einzelwertberichtigung. Hinweis: Bei der Einstellung wird die USt nicht korrigiert.',
    explanation: 'EWB = 2.400,00 € netto: 6952 Einstellung in EWB an 367 Einzelwertberichtigung.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · EWB',
    relevantAccounts: ['6952', '367'],
    expectedLines: [line('6952', 'soll', 240_000), line('367', 'haben', 240_000)],
  }),
  booking({
    id: 'ex-wb-11',
    themeId: 'wertberichtigung',
    title: 'Nachbuchung PWB',
    difficulty: 'mittel',
    exerciseType: 'booking',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Soll-PWB 2 % auf einwandfreie Forderungen netto 180.000,00 €. Alter PWB-Bestand 2.800,00 €. Buche nur die Nachbuchung.',
    explanation:
      'Soll-PWB 3.600,00 € − Bestand 2.800,00 € = 800,00 € Nachbuchung: 6953 an 368.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · PWB',
    relevantAccounts: ['6953', '368'],
    expectedLines: [line('6953', 'soll', 80_000), line('368', 'haben', 80_000)],
  }),
  booking({
    id: 'ex-wb-12',
    themeId: 'wertberichtigung',
    title: 'Uneinbringlichkeit mit USt-Korrektur',
    difficulty: 'schwer',
    exerciseType: 'booking',
    vatMode: 'mit',
    amountKind: 'brutto',
    validationStatus: 'key-ready',
    prompt:
      'Die Forderung Mira OHG 7.140,00 € brutto wird uneinbringlich. Es war keine EWB gebucht. Buche Abschreibung netto und USt-Korrektur in einem Satz.',
    explanation:
      'Netto 6.000,00 € Aufwand 6951, USt 1.140,00 € an 480, Haben 241 7.140,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Ausfall',
    relevantAccounts: ['6951', '480', '241'],
    expectedLines: [
      line('6951', 'soll', 600_000),
      line('480', 'soll', 114_000),
      line('241', 'haben', 714_000),
    ],
  }),
  booking({
    id: 'ex-wb-13',
    themeId: 'wertberichtigung',
    title: 'Auflösung EWB nach Teilzahlung',
    difficulty: 'schwer',
    exerciseType: 'booking',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Auf eine früher einzelwertberichtigte Forderung gehen unerwartet 1.500,00 € per Bank ein; die EWB 367 steht noch mit 1.500,00 €. Buche nur die Auflösung der Wertberichtigung.',
    explanation: '367 EWB an 545 Erträge aus der Auflösung von Wertberichtigungen 1.500,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Auflösung EWB',
    relevantAccounts: ['367', '545'],
    expectedLines: [line('367', 'soll', 150_000), line('545', 'haben', 150_000)],
  }),
  choice({
    id: 'ex-wb-14',
    themeId: 'wertberichtigung',
    title: 'USt bei EWB-Einstellung',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'mit',
    amountKind: 'netto',
    validationStatus: 'key-ready',
    prompt: 'Wann wird die Umsatzsteuer bei zweifelhaften Forderungen korrigiert?',
    explanation:
      'Bei der bloßen EWB-Einstellung bleibt die USt unberührt. Die Korrektur erfolgt erst bei endgültiger Uneinbringlichkeit.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · USt und EWB',
    relevantAccounts: ['6952', '367', '480'],
    expectedChoice: {
      correctOptionId: 'ausfall',
      options: [
        {
          id: 'ausfall',
          label: 'Erst wenn die Forderung endgültig uneinbringlich ist',
        },
        {
          id: 'ewb',
          label: 'Bereits bei jeder Einstellung der Einzelwertberichtigung',
        },
        {
          id: 'pwb',
          label: 'Nur bei der Pauschalwertberichtigung',
        },
        {
          id: 'nie',
          label: 'Niemals, weil Forderungen immer brutto bleiben',
        },
      ],
    },
  }),

  // ——— fremdwaehrung ———
  // Schulkontenrahmen ohne Devisenkonto: Kursverlust 699, Kursgewinn 543.
  booking({
    id: 'ex-f-06',
    themeId: 'fremdwaehrung',
    title: 'Zugang Fremdwährungsverbindlichkeit',
    difficulty: 'leicht',
    exerciseType: 'booking',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Neckartech AG kauft Handelswaren für 10.000 USD auf Ziel. Kurs am Zugangstag: 1 USD = 0,92 €. Ohne Einfuhrumsatzsteuer. Buche den Zugang.',
    explanation: '10.000 × 0,92 = 9.200,00 €: 608 an 44.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Fremdwährung',
    relevantAccounts: ['608', '44'],
    expectedLines: [line('608', 'soll', 920_000), line('44', 'haben', 920_000)],
  }),
  numeric({
    id: 'ex-f-07',
    themeId: 'fremdwaehrung',
    title: 'Bilanzansatz kurzfristig § 256a HGB',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Dieselbe Verbindlichkeit 10.000 USD: Buchwert 9.200,00 €. Bilanzstichtag 31.12.2026, Restlaufzeit am Stichtag 2 Monate (≤ 1 Jahr). Devisenkassamittelkurs am Stichtag: 1 USD = 0,97 €. Welcher Euro-Betrag steht nach § 256a HGB in der Bilanz?',
    explanation:
      'Restlaufzeit ≤ 1 Jahr: § 256a HGB verlangt den Devisenkassamittelkurs am Bilanzstichtag. 10.000 × 0,97 = 9.700,00 €. Der höhere Erfüllungsbetrag entspricht zugleich dem Höchstwertprinzip bei Verbindlichkeiten.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · § 256a HGB kurzfristig',
    relevantAccounts: ['44'],
    expectedNumeric: { value: 9_700, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  booking({
    id: 'ex-f-08',
    themeId: 'fremdwaehrung',
    title: 'Kursverlust am Bilanzstichtag',
    difficulty: 'mittel',
    exerciseType: 'booking',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Verbindlichkeit 10.000 USD, Bilanzstichtag 31.12.2026, Restlaufzeit 2 Monate (≤ 1 Jahr). Buchwert 9.200,00 € auf den Stichtagskurswert 9.700,00 € anpassen. Buche den Kursverlust. (Kein Devisenkonto — 699.)',
    explanation:
      'Kurzfristig nach § 256a HGB: Stichtagskurs ist maßgebend. Kursverlust 500,00 €: 699 an 44.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · § 256a HGB Kursverlust',
    relevantAccounts: ['699', '44'],
    expectedLines: [line('699', 'soll', 50_000), line('44', 'haben', 50_000)],
  }),
  booking({
    id: 'ex-f-09',
    themeId: 'fremdwaehrung',
    title: 'Zahlung mit Kursgewinn',
    difficulty: 'schwer',
    exerciseType: 'booking',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Nach dem Abschluss 31.12.2026 steht die kurzfristige Verbindlichkeit mit 9.700,00 € (10.000 USD). Zahlung am 15.02.2027 per Bank zum Kurs 1 USD = 0,94 €. Buche Zahlung und realisierten Kursgewinn (543) in einem Satz.',
    explanation:
      'Zahlungsbetrag 9.400,00 €, Buchwert 9.700,00 € → realisierter Kursgewinn 300,00 €: 44 an 280 und 543.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Kursgewinn bei Zahlung',
    relevantAccounts: ['44', '280', '543'],
    expectedLines: [
      line('44', 'soll', 970_000),
      line('280', 'haben', 940_000),
      line('543', 'haben', 30_000),
    ],
  }),
  choice({
    id: 'ex-f-10',
    themeId: 'fremdwaehrung',
    title: 'Höchstwertprinzip Verbindlichkeiten',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Eine USD-Verbindlichkeit mit Restlaufzeit ≤ 1 Jahr ist am Bilanzstichtag in Euro teurer als bei Zugang. Was folgt aus § 256a HGB und dem Höchstwertprinzip?',
    explanation:
      'Bei Restlaufzeit ≤ 1 Jahr ist der Devisenkassamittelkurs am Stichtag maßgebend; der höhere Euro-Erfüllungsbetrag führt zum Kursverlust. Unrealisierte Kursgewinne bei langfristigen Posten (> 1 Jahr) werden durch das Anschaffungskostenprinzip begrenzt.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · § 256a HGB Höchstwert',
    relevantAccounts: ['44', '699'],
    expectedChoice: {
      correctOptionId: 'hoch',
      options: [
        {
          id: 'hoch',
          label: 'Ansatz zum höheren Euro-Betrag und Buchung eines Kursverlusts',
        },
        {
          id: 'niedrig',
          label: 'Ansatz zum niedrigeren Euro-Betrag nach Niederstwertprinzip',
        },
        {
          id: 'behalt',
          label: 'Immer Beibehaltung des Zugangskurses ohne Anpassung',
        },
        {
          id: 'gewinn',
          label: 'Sofortiger Ausweis eines unrealisierten Kursgewinns',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-f-11',
    themeId: 'fremdwaehrung',
    title: 'Kursdifferenz kurzfristig berechnen',
    difficulty: 'leicht',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      '8.000 USD Verbindlichkeit, Zugangskurs 0,85 €. Bilanzstichtag 31.12.2026, Restlaufzeit 6 Monate (≤ 1 Jahr), Stichtagskurs 0,90 €. Um wie viel Euro steigt die Verbindlichkeit am Stichtag?',
    explanation:
      'Kurzfristig nach § 256a HGB: 8.000 × (0,90 − 0,85) = 400,00 € Aufstockung / Kursverlust.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · § 256a HGB Kursdifferenz',
    relevantAccounts: ['44', '699'],
    expectedNumeric: { value: 400, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-f-12',
    themeId: 'fremdwaehrung',
    title: 'Langfristige Verbindlichkeit § 256a HGB',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Darlehensverbindlichkeit 20.000 USD, Zugangskurs 0,95 € → Buchwert 19.000,00 €. Bilanzstichtag 31.12.2026, Restlaufzeit 3 Jahre (> 1 Jahr). Stichtagskurs 0,90 € (Verbindlichkeit wäre nur noch 18.000,00 € wert). Welcher Euro-Betrag bleibt in der Bilanz?',
    explanation:
      'Restlaufzeit > 1 Jahr: § 256a HGB i. V. m. Anschaffungskosten-/Höchstwertprinzip. Ein unrealisierter Kursgewinn (günstigerer Kurs) wird nicht angesetzt — Buchwert 19.000,00 € bleibt.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · § 256a HGB langfristig',
    relevantAccounts: ['42'],
    expectedNumeric: { value: 19_000, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  choice({
    id: 'ex-f-13',
    themeId: 'fremdwaehrung',
    title: '§ 256a HGB Restlaufzeit-Regel',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Wann muss eine Fremdwährungsverbindlichkeit am Bilanzstichtag zwingend zum Devisenkassamittelkurs umgerechnet werden?',
    explanation:
      '§ 256a HGB: Bei Restlaufzeit von einem Jahr oder weniger ist der Stichtagskurs maßgebend. Bei längerer Restlaufzeit begrenzt das Anschaffungskostenprinzip unrealisierte Gewinne (bei Verbindlichkeiten: keine Abstockung bei günstigerem Kurs).',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · § 256a HGB Regel',
    relevantAccounts: ['44', '42'],
    expectedChoice: {
      correctOptionId: 'kurz',
      options: [
        {
          id: 'kurz',
          label: 'Bei Restlaufzeit von höchstens einem Jahr',
        },
        {
          id: 'lang',
          label: 'Nur bei Restlaufzeit von mehr als fünf Jahren',
        },
        {
          id: 'nie',
          label: 'Nie, der Zugangskurs gilt immer unverändert',
        },
        {
          id: 'wahl',
          label: 'Nur wenn die Satzung es ausdrücklich verlangt',
        },
      ],
    },
  }),

  // ——— bewertung-gob ———
  choice({
    id: 'ex-gob-01',
    themeId: 'bewertung-gob',
    title: 'Vorsichtsprinzip',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: 'Was verlangt das Vorsichtsprinzip bei der Bilanzierung?',
    explanation:
      'Vermögen und Gewinne eher zurückhaltend, Schulden und Verluste eher vollständig — Grundlage für Realisations- und Imparitätsprinzip.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · GoB',
    relevantAccounts: ['300'],
    expectedChoice: {
      correctOptionId: 'vorsicht',
      options: [
        {
          id: 'vorsicht',
          label: 'Risiken und Verluste berücksichtigen, Gewinne erst bei Realisation',
        },
        {
          id: 'optimism',
          label: 'Mögliche Gewinne möglichst früh ausweisen',
        },
        {
          id: 'cash',
          label: 'Nur Zahlungsein- und -ausgänge zählen',
        },
        {
          id: 'tax',
          label: 'Steuerbilanz und Handelsbilanz müssen immer identisch sein',
        },
      ],
    },
  }),
  choice({
    id: 'ex-gob-02',
    themeId: 'bewertung-gob',
    title: 'Realisationsprinzip',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: 'Wann darf ein Umsatzgewinn nach dem Realisationsprinzip ausgewiesen werden?',
    explanation:
      'Erst wenn der Umsatz realisiert ist (typisch: Gefahrübergang / Leistung erbracht), nicht schon bei bloßer Preiserhöhung am Lager.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Realisation',
    relevantAccounts: ['501', '240'],
    expectedChoice: {
      correctOptionId: 'real',
      options: [
        {
          id: 'real',
          label: 'Wenn der Umsatz durch Umsatzakt realisiert ist',
        },
        {
          id: 'order',
          label: 'Bereits bei Eingang der Kundenbestellung',
        },
        {
          id: 'price',
          label: 'Sobald der Marktpreis der Vorräte steigt',
        },
        {
          id: 'plan',
          label: 'Sobald der Geschäftsplan einen Gewinn prognostiziert',
        },
      ],
    },
  }),
  choice({
    id: 'ex-gob-03',
    themeId: 'bewertung-gob',
    title: 'Imparitätsprinzip',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: 'Was beschreibt das Imparitätsprinzip?',
    explanation:
      'Vorhersehbare Verluste werden bereits erfasst (imparitätisch), noch nicht realisierte Gewinne nicht — ungleiche Behandlung von Gewinn und Verlust.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Imparität',
    relevantAccounts: ['653', '44'],
    expectedChoice: {
      correctOptionId: 'impar',
      options: [
        {
          id: 'impar',
          label: 'Verluste antizipieren, Gewinne erst bei Realisation ausweisen',
        },
        {
          id: 'equal',
          label: 'Gewinne und Verluste stets symmetrisch behandeln',
        },
        {
          id: 'taxonly',
          label: 'Nur in der Steuerbilanz anzuwenden',
        },
        {
          id: 'cashflow',
          label: 'Ausschließlich die indirekte Cashflow-Rechnung steuern',
        },
      ],
    },
  }),
  choice({
    id: 'ex-gob-04',
    themeId: 'bewertung-gob',
    title: 'Niederstwert vs. Höchstwert',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: 'Welches Prinzip gilt für Verbindlichkeiten in Fremdwährung am Bilanzstichtag?',
    explanation:
      'Verbindlichkeiten: Höchstwertprinzip. Vermögensgegenstände des UV: strenges Niederstwertprinzip.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Höchst-/Niederstwert',
    relevantAccounts: ['44', '221'],
    expectedChoice: {
      correctOptionId: 'hoechst',
      options: [
        { id: 'hoechst', label: 'Höchstwertprinzip' },
        { id: 'nieder', label: 'Strenges Niederstwertprinzip' },
        { id: 'gemildert', label: 'Gemildertes Niederstwertprinzip' },
        { id: 'ansch', label: 'Ausschließlich Anschaffungskostenprinzip ohne Stichtagsanpassung' },
      ],
    },
  }),
  choice({
    id: 'ex-gob-05',
    themeId: 'bewertung-gob',
    title: 'Stichtagsprinzip',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: 'Wonach richtet sich die Bewertung nach dem Stichtagsprinzip?',
    explanation:
      'Maßgeblich sind die Verhältnisse am Abschlussstichtag; wertaufhellende Tatsachen bis zur Aufstellung dürfen einbezogen werden, wertbegründende Ereignisse danach nicht.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Stichtag',
    relevantAccounts: ['801'],
    expectedChoice: {
      correctOptionId: 'stichtag',
      options: [
        {
          id: 'stichtag',
          label: 'Nach den Verhältnissen am Bilanzstichtag (ggf. wertaufhellend)',
        },
        {
          id: 'future',
          label: 'Nach dem erwarteten Durchschnittskurs der nächsten fünf Jahre',
        },
        {
          id: 'founding',
          label: 'Nach den Gründungskosten der Gesellschaft',
        },
        {
          id: 'tax',
          label: 'Ausschließlich nach dem letzten Steuerbescheid',
        },
      ],
    },
  }),
  choice({
    id: 'ex-gob-06',
    themeId: 'bewertung-gob',
    title: 'Maßgeblichkeitsprinzip',
    difficulty: 'mittel',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: 'Was bedeutet die Maßgeblichkeit der Handelsbilanz für die Steuerbilanz?',
    explanation:
      'Handelsrechtliche Ansätze und Bewertungen sind grundsätzlich maßgeblich für die Steuerbilanz, soweit keine steuerlichen Sonderregeln entgegenstehen (und umgekehrt die umgekehrte Maßgeblichkeit historisch/teilweise).',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Maßgeblichkeit',
    relevantAccounts: ['300'],
    expectedChoice: {
      correctOptionId: 'massgeb',
      options: [
        {
          id: 'massgeb',
          label: 'Handelsbilanzansätze prägen grundsätzlich die Steuerbilanz',
        },
        {
          id: 'ignore',
          label: 'Handels- und Steuerbilanz dürfen niemals dieselben Werte haben',
        },
        {
          id: 'onlyust',
          label: 'Es betrifft nur die Umsatzsteuer-Voranmeldung',
        },
        {
          id: 'ifrs',
          label: 'Es verpflichtet zur IFRS-Konzernbilanz',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-gob-07',
    themeId: 'bewertung-gob',
    title: 'Niederstwert-Differenz berechnen',
    difficulty: 'leicht',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Rohstoffe Buchwert 14.200,00 €, beizulegender Wert am Stichtag 13.450,00 €. Wie hoch ist die Abschreibung nach strengem Niederstwert in Euro?',
    explanation: '14.200,00 − 13.450,00 = 750,00 € Abschreibungsbedarf.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Niederstwertrechnung',
    relevantAccounts: ['200', '653'],
    expectedNumeric: { value: 750, unit: '€', tolerance: 0.01, decimals: 2 },
  }),

  // ——— ag-gewinnverwendung ———
  numeric({
    id: 'ex-ag-01',
    themeId: 'ag-gewinnverwendung',
    title: 'Gesetzliche Rücklage § 150 AktG',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Donau AG: gezeichnetes Kapital 500.000,00 €, gesetzliche Rücklage bisher 32.000,00 €, Kapitalrücklage nach § 272 Abs. 2 Nr. 1–3 HGB = 0,00 €, Verlustvortrag = 0,00 €, Jahresüberschuss 80.000,00 €. Wie viel Euro sind nach § 150 Abs. 2 AktG mindestens in die gesetzliche Rücklage einzustellen?',
    explanation:
      'Nach § 150 Abs. 2 AktG: 5 % des um einen Verlustvortrag geminderten Jahresüberschusses, bis gesetzliche Rücklage und Kapitalrücklagen nach § 272 Abs. 2 Nr. 1–3 HGB zusammen 10 % des gezeichneten Kapitals erreichen. Ziel 10 % × 500.000 = 50.000. Bestand 32.000 + 0 = 32.000 → Fehlbetrag 18.000. Bemessung 5 % × (80.000 − 0) = 4.000 → Einstellung 4.000,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · § 150 Abs. 2 AktG',
    relevantAccounts: ['321', '34', '31'],
    expectedNumeric: { value: 4_000, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  booking({
    id: 'ex-ag-02',
    themeId: 'ag-gewinnverwendung',
    title: 'Buchung gesetzliche Rücklage',
    difficulty: 'leicht',
    exerciseType: 'booking',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Einstellung in die gesetzliche Rücklage 4.000,00 € aus dem Jahresüberschuss. Buche die Einstellung.',
    explanation: '34 Jahresüberschuss an 321 gesetzliche Rücklage 4.000,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · § 150 AktG',
    relevantAccounts: ['34', '321'],
    expectedLines: [line('34', 'soll', 400_000), line('321', 'haben', 400_000)],
  }),
  booking({
    id: 'ex-ag-03',
    themeId: 'ag-gewinnverwendung',
    title: 'Andere Gewinnrücklagen',
    difficulty: 'leicht',
    exerciseType: 'booking',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Vorstand und Aufsichtsrat stellen weitere 20.000,00 € in andere Gewinnrücklagen ein. Buche die Einstellung.',
    explanation: '34 Jahresüberschuss an 324 andere Gewinnrücklagen 20.000,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Gewinnrücklagen',
    relevantAccounts: ['34', '324'],
    expectedLines: [line('34', 'soll', 2_000_000), line('324', 'haben', 2_000_000)],
  }),
  numeric({
    id: 'ex-ag-04',
    themeId: 'ag-gewinnverwendung',
    title: 'Bilanzgewinn ermitteln',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Jahresüberschuss 80.000,00 €, Einstellung gesetzliche Rücklage 4.000,00 €, andere Gewinnrücklagen 20.000,00 €, Gewinnvortrag aus Vorjahr 2.500,00 €. Wie hoch ist der Bilanzgewinn in Euro?',
    explanation: '80.000 − 4.000 − 20.000 + 2.500 = 58.500,00 € Bilanzgewinn.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Bilanzgewinn',
    relevantAccounts: ['335', '34', '332'],
    expectedNumeric: { value: 58_500, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  booking({
    id: 'ex-ag-05',
    themeId: 'ag-gewinnverwendung',
    title: 'Dividendenbeschluss',
    difficulty: 'mittel',
    exerciseType: 'booking',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Hauptversammlung beschließt Dividende 45.000,00 € aus dem Bilanzgewinn. Buche die Verbindlichkeit gegenüber den Aktionären über sonstige Verbindlichkeiten 489.',
    explanation: '335 Bilanzergebnis an 489 sonstige Verbindlichkeiten 45.000,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Dividende',
    relevantAccounts: ['335', '489'],
    expectedLines: [line('335', 'soll', 4_500_000), line('489', 'haben', 4_500_000)],
  }),
  booking({
    id: 'ex-ag-06',
    themeId: 'ag-gewinnverwendung',
    title: 'Gewinnvortrag auf neue Rechnung',
    difficulty: 'leicht',
    exerciseType: 'booking',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Vom Bilanzgewinn verbleiben 13.500,00 € als Gewinnvortrag. Buche die Einstellung auf neue Rechnung.',
    explanation: '335 Bilanzergebnis an 339 Ergebnisvortrag auf neue Rechnung 13.500,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · Gewinnvortrag',
    relevantAccounts: ['335', '339'],
    expectedLines: [line('335', 'soll', 1_350_000), line('339', 'haben', 1_350_000)],
  }),
  choice({
    id: 'ex-ag-07',
    themeId: 'ag-gewinnverwendung',
    title: 'Zweck der gesetzlichen Rücklage',
    difficulty: 'leicht',
    exerciseType: 'choice',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt: 'Wozu dient die gesetzliche Rücklage nach § 150 AktG vor allem?',
    explanation:
      'Sie stärkt das Haftungskapital und darf nur unter engen Voraussetzungen aufgelöst werden — Gläubigerschutz und Kapitalerhaltung.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · § 150 AktG Zweck',
    relevantAccounts: ['321'],
    expectedChoice: {
      correctOptionId: 'schutz',
      options: [
        {
          id: 'schutz',
          label: 'Kapitalerhaltung und Gläubigerschutz durch gebundenes Eigenkapital',
        },
        {
          id: 'bonus',
          label: 'Sofortige Ausschüttung an den Vorstand',
        },
        {
          id: 'ust',
          label: 'Verrechnung der Umsatzsteuer-Zahllast',
        },
        {
          id: 'afa',
          label: 'Finanzierung der degressiven AfA',
        },
      ],
    },
  }),
  numeric({
    id: 'ex-ag-08',
    themeId: 'ag-gewinnverwendung',
    title: '§ 150 AktG mit Kapitalrücklage',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Main AG: gezeichnetes Kapital 200.000,00 €, gesetzliche Rücklage 5.000,00 €, Kapitalrücklage nach § 272 Abs. 2 Nr. 1–3 HGB 14.000,00 €, Verlustvortrag 0,00 €, Jahresüberschuss 40.000,00 €. Wie viel Euro sind nach § 150 Abs. 2 AktG mindestens in die gesetzliche Rücklage einzustellen?',
    explanation:
      'Ziel 10 % × 200.000 = 20.000. Bestand gesetzliche Rücklage + Kapitalrücklage = 5.000 + 14.000 = 19.000 → Fehlbetrag 1.000. 5 % × 40.000 = 2.000, begrenzt auf Fehlbetrag → Einstellung 1.000,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · § 150 Abs. 2 AktG Kapitalrücklage',
    relevantAccounts: ['321', '31', '34'],
    expectedNumeric: { value: 1_000, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-ag-09',
    themeId: 'ag-gewinnverwendung',
    title: '§ 150 AktG mit Verlustvortrag',
    difficulty: 'schwer',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Isar AG: gezeichnetes Kapital 400.000,00 €, gesetzliche Rücklage 10.000,00 €, Kapitalrücklage nach § 272 Abs. 2 Nr. 1–3 HGB 0,00 €, Jahresüberschuss 50.000,00 €, Verlustvortrag 10.000,00 €. Wie viel Euro sind nach § 150 Abs. 2 AktG mindestens einzustellen?',
    explanation:
      'Ziel 10 % × 400.000 = 40.000. Bestand 10.000 + 0 → Fehlbetrag 30.000. Bemessungsgrundlage = 50.000 − 10.000 Verlustvortrag = 40.000; 5 % × 40.000 = 2.000 → Einstellung 2.000,00 €.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · § 150 Abs. 2 AktG Verlustvortrag',
    relevantAccounts: ['321', '34', '332'],
    expectedNumeric: { value: 2_000, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
  numeric({
    id: 'ex-ag-10',
    themeId: 'ag-gewinnverwendung',
    title: '§ 150 AktG Grenze bereits erreicht',
    difficulty: 'mittel',
    exerciseType: 'numeric',
    vatMode: 'ohne',
    amountKind: 'ohne USt',
    validationStatus: 'key-ready',
    prompt:
      'Lech AG: gezeichnetes Kapital 100.000,00 €, gesetzliche Rücklage 4.000,00 €, Kapitalrücklage nach § 272 Abs. 2 Nr. 1–3 HGB 6.000,00 €, Verlustvortrag 0,00 €, Jahresüberschuss 25.000,00 €. Wie viel Euro sind nach § 150 Abs. 2 AktG noch einzustellen?',
    explanation:
      'Ziel 10 % × 100.000 = 10.000. Bestand 4.000 + 6.000 = 10.000 → Fehlbetrag 0. Einstellung 0,00 €, obwohl 5 % von 25.000 = 1.250 wären.',
    sourceRef: 'FibuFlow originär · WG BW Kap. G · § 150 Abs. 2 AktG Grenze erreicht',
    relevantAccounts: ['321', '31', '34'],
    expectedNumeric: { value: 0, unit: '€', tolerance: 0.01, decimals: 2 },
  }),
]
