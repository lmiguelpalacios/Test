import type { LearningState } from '../types/learning'
import { ABSCHLUSS_EXERCISES } from './abschlussExercises'
import {
  ABITUR_THEME_IDS,
  BESCHAFFUNG_MARKETING_THEME_IDS,
  buildPracticeCatalog,
  INV_FIN_THEME_IDS,
  isAbiturThemeId,
  isBeschaffungMarketingThemeId,
  isInvFinThemeId,
  isKlrThemeId,
  KLR_THEME_IDS,
  type PracticeTask,
} from './catalog'
import { KENNZAHLEN_EXERCISES } from './kennzahlenExercises'

export const UEBEN_HUB_PATH = '/ueben'
export const UEBEN_BUCHUNGSSAETZE_PATH = '/ueben/buchungssaetze'
export const UEBEN_ABSCHLUSS_PATH = '/ueben/abschluss'
export const UEBEN_KENNZAHLEN_PATH = '/ueben/kennzahlen'
export const UEBEN_KLR_PATH = '/ueben/klr'
export const UEBEN_INVESTITION_FINANZIERUNG_PATH = '/ueben/investition-finanzierung'
export const UEBEN_BESCHAFFUNG_MARKETING_PATH = '/ueben/beschaffung-marketing'
export const UEBEN_ABITUR_PATH = '/ueben/abitur'
export const UEBEN_THEMA_VORSCHLAGEN_PATH = '/ueben/thema-vorschlagen'
export const UEBEN_GENERATOR_PATH = '/ueben/generator'

/** Bestehende Übungs-URLs, die Lesezeichen und Empfehlungen weiter treffen müssen. */
export const UEBEN_PRESERVED_PATHS = [
  '/ueben',
  '/ueben/generator',
  '/ueben/themen/:themeId',
  '/ueben/themen/:themeId/:taskId',
  '/ueben/aufgaben/:taskId',
] as const

export const LERNEN_PRESERVED_PATHS = [
  '/lernen',
  '/lernen/:topicId',
  '/lernen/:topicId/:unitId',
] as const

export type UebenHubCategoryId =
  | 'buchungssaetze'
  | 'abschluss'
  | 'kennzahlen'
  | 'klr'
  | 'investition-finanzierung'
  | 'beschaffung-marketing'
  | 'abitur'
  | 'thema-vorschlagen'

export interface UebenHubCategory {
  id: UebenHubCategoryId
  title: string
  description: string
  path: string
  status: 'ready' | 'partial' | 'upcoming'
  statusLabel: string
}

export const UEBEN_HUB_CATEGORIES: UebenHubCategory[] = [
  {
    id: 'buchungssaetze',
    title: 'Buchungssätze',
    description:
      'Alle bisherigen Buchungsthemen, der Filter Alle / Mit USt / Ohne USt und der Ultra-Übungsgenerator.',
    path: UEBEN_BUCHUNGSSAETZE_PATH,
    status: 'ready',
    statusLabel: 'Aufgaben bereit',
  },
  {
    id: 'abschluss',
    title: 'Kontenabschluss, GuV & Bilanz',
    description:
      'Kontenabschluss über 801 und 802, GuV-Ergebnis, Bilanzstruktur und Bilanzveränderungen.',
    path: UEBEN_ABSCHLUSS_PATH,
    status: 'ready',
    statusLabel: 'Aufgaben bereit',
  },
  {
    id: 'kennzahlen',
    title: 'BWL-Kennzahlen',
    description:
      'Kapitalstruktur, Anlagendeckung, Liquidität, Rentabilität, Cashflow, Strukturbilanz und Leverage aus Mini-Bilanz und GuV.',
    path: UEBEN_KENNZAHLEN_PATH,
    status: 'ready',
    statusLabel: 'Aufgaben bereit',
  },
  {
    id: 'klr',
    title: 'Kosten- und Leistungsrechnung (KLR)',
    description:
      'Kapitel B: Grundlagen, Abgrenzung, Kostenanalyse, BAB, Vollkostenkalkulation und Deckungsbeitrag.',
    path: UEBEN_KLR_PATH,
    status: 'ready',
    statusLabel: 'Aufgaben bereit',
  },
  {
    id: 'investition-finanzierung',
    title: 'Investition & Finanzierung',
    description:
      'Kapitel D–F: statische und dynamische Investition, Darlehen, Leasing, Innenfinanzierung, AG und Kapitalerhöhung.',
    path: UEBEN_INVESTITION_FINANZIERUNG_PATH,
    status: 'ready',
    statusLabel: 'Aufgaben bereit',
  },
  {
    id: 'beschaffung-marketing',
    title: 'Beschaffung & Marketing',
    description:
      'Kapitel A & C: Beschaffungsstrategien, Lagerkennzahlen, Marktforschung, Produkt-/Preispolitik sowie Distribution und Kommunikation.',
    path: UEBEN_BESCHAFFUNG_MARKETING_PATH,
    status: 'ready',
    statusLabel: 'Aufgaben bereit',
  },
  {
    id: 'abitur',
    title: 'Original-Abituraufgaben (BWL BW)',
    description:
      'Ausgewählte Teilaufgaben aus schriftlichen Abiturprüfungen im Fach BWL am Wirtschaftsgymnasium Baden-Württemberg (Profil Wirtschaft).',
    path: UEBEN_ABITUR_PATH,
    status: 'ready',
    statusLabel: 'Aufgaben bereit',
  },
  {
    id: 'thema-vorschlagen',
    title: 'Thema vorschlagen',
    description:
      'Fehlt ein Übungsthema? Schlage es vor — wir prüfen den Wunsch und bauen passende Übungen.',
    path: UEBEN_THEMA_VORSCHLAGEN_PATH,
    status: 'ready',
    statusLabel: 'Vorschläge möglich',
  },
]

const ABSCHLUSS_TYPES = new Set(['t_accounts', 'guv', 'bilanz', 'fall', 'close_accounts'])

export function isAbschlussPracticeTask(task: PracticeTask): boolean {
  if (ABSCHLUSS_TYPES.has(task.exerciseType)) return true
  if (task.themeId === 'komplex') return true
  return task.id === 'lt-13' || task.id === 'lt-14' || task.id === 'lt-15'
}

export function isKlrPracticeTask(task: PracticeTask): boolean {
  return isKlrThemeId(task.themeId)
}

export function isInvFinPracticeTask(task: PracticeTask): boolean {
  return isInvFinThemeId(task.themeId)
}

export function isBeschaffungMarketingPracticeTask(task: PracticeTask): boolean {
  return isBeschaffungMarketingThemeId(task.themeId)
}

export function isAbiturPracticeTask(task: PracticeTask): boolean {
  return isAbiturThemeId(task.themeId)
}

export function listAbschlussPracticeTasks(): PracticeTask[] {
  return buildPracticeCatalog().filter(isAbschlussPracticeTask)
}

export function listKlrPracticeTasks(): PracticeTask[] {
  return buildPracticeCatalog().filter(isKlrPracticeTask)
}

export function listKlrTaskIds(): string[] {
  return listKlrPracticeTasks().map((task) => task.id)
}

export function listInvFinPracticeTasks(): PracticeTask[] {
  return buildPracticeCatalog().filter(isInvFinPracticeTask)
}

export function listInvFinTaskIds(): string[] {
  return listInvFinPracticeTasks().map((task) => task.id)
}

export function listBeschaffungMarketingPracticeTasks(): PracticeTask[] {
  return buildPracticeCatalog().filter(isBeschaffungMarketingPracticeTask)
}

export function listBeschaffungMarketingTaskIds(): string[] {
  return listBeschaffungMarketingPracticeTasks().map((task) => task.id)
}

export function listAbiturPracticeTasks(): PracticeTask[] {
  return buildPracticeCatalog().filter(isAbiturPracticeTask)
}

export function listAbiturTaskIds(): string[] {
  return listAbiturPracticeTasks().map((task) => task.id)
}

export function countCompleted(
  tasks: readonly PracticeTask[],
  learning: LearningState,
): number {
  return countCompletedIds(
    tasks.map((task) => task.id),
    learning,
  )
}

export function countCompletedIds(
  ids: readonly string[],
  learning: LearningState,
): number {
  const done = new Set(
    learning.progress.filter((item) => item.completed).map((item) => item.taskId),
  )
  return ids.filter((id) => done.has(id)).length
}

export function listAbschlussInteractiveIds(): string[] {
  return ABSCHLUSS_EXERCISES.map((task) => task.id)
}

export function listKennzahlenTaskIds(): string[] {
  return KENNZAHLEN_EXERCISES.map((task) => task.id)
}

export function abschlussHubCounts(learning: LearningState): {
  total: number
  completed: number
} {
  const catalog = listAbschlussPracticeTasks()
  const ids = [...catalog.map((task) => task.id), ...listAbschlussInteractiveIds()]
  return { total: ids.length, completed: countCompletedIds(ids, learning) }
}

export function kennzahlenHubCounts(learning: LearningState): {
  total: number
  completed: number
} {
  const ids = listKennzahlenTaskIds()
  return { total: ids.length, completed: countCompletedIds(ids, learning) }
}

export function klrHubCounts(learning: LearningState): {
  total: number
  completed: number
  themeCount: number
} {
  const ids = listKlrTaskIds()
  return {
    total: ids.length,
    completed: countCompletedIds(ids, learning),
    themeCount: KLR_THEME_IDS.length,
  }
}

export function invFinHubCounts(learning: LearningState): {
  total: number
  completed: number
  themeCount: number
} {
  const ids = listInvFinTaskIds()
  return {
    total: ids.length,
    completed: countCompletedIds(ids, learning),
    themeCount: INV_FIN_THEME_IDS.length,
  }
}

export function beschaffungMarketingHubCounts(learning: LearningState): {
  total: number
  completed: number
  themeCount: number
} {
  const ids = listBeschaffungMarketingTaskIds()
  return {
    total: ids.length,
    completed: countCompletedIds(ids, learning),
    themeCount: BESCHAFFUNG_MARKETING_THEME_IDS.length,
  }
}

export function abiturHubCounts(learning: LearningState): {
  total: number
  completed: number
  themeCount: number
} {
  const ids = listAbiturTaskIds()
  return {
    total: ids.length,
    completed: countCompletedIds(ids, learning),
    themeCount: ABITUR_THEME_IDS.length,
  }
}

export function hubCategoriesWithProgress(
  learning: LearningState,
): UebenHubCategory[] {
  const abschluss = abschlussHubCounts(learning)
  const kennzahlen = kennzahlenHubCounts(learning)
  const klr = klrHubCounts(learning)
  const invFin = invFinHubCounts(learning)
  const beschaffungMarketing = beschaffungMarketingHubCounts(learning)
  const abitur = abiturHubCounts(learning)
  return UEBEN_HUB_CATEGORIES.map((category) => {
    if (category.id === 'abschluss') {
      return {
        ...category,
        statusLabel: `${abschluss.completed}/${abschluss.total} abgeschlossen`,
      }
    }
    if (category.id === 'kennzahlen') {
      return {
        ...category,
        statusLabel: `${kennzahlen.completed}/${kennzahlen.total} abgeschlossen`,
      }
    }
    if (category.id === 'klr') {
      return {
        ...category,
        statusLabel: `${klr.completed}/${klr.total} abgeschlossen`,
      }
    }
    if (category.id === 'investition-finanzierung') {
      return {
        ...category,
        statusLabel: `${invFin.completed}/${invFin.total} abgeschlossen`,
      }
    }
    if (category.id === 'beschaffung-marketing') {
      return {
        ...category,
        statusLabel: `${beschaffungMarketing.completed}/${beschaffungMarketing.total} abgeschlossen`,
      }
    }
    if (category.id === 'abitur') {
      return {
        ...category,
        statusLabel: `${abitur.completed}/${abitur.total} abgeschlossen`,
      }
    }
    return category
  })
}

export function practiceProgressTarget(taskId: string): { title?: string; path: string } {
  const abschluss = ABSCHLUSS_EXERCISES.find((task) => task.id === taskId)
  if (abschluss) {
    return { title: abschluss.title, path: `/ueben/abschluss/${abschluss.id}` }
  }
  const kennzahl = KENNZAHLEN_EXERCISES.find((task) => task.id === taskId)
  if (kennzahl) {
    return { title: kennzahl.title, path: `/ueben/kennzahlen/${kennzahl.id}` }
  }
  const klr = listKlrPracticeTasks().find((task) => task.id === taskId)
  if (klr) {
    return { title: klr.title, path: practiceTaskPath(klr) }
  }
  const invFin = listInvFinPracticeTasks().find((task) => task.id === taskId)
  if (invFin) {
    return { title: invFin.title, path: practiceTaskPath(invFin) }
  }
  const beschaffungMarketing = listBeschaffungMarketingPracticeTasks().find(
    (task) => task.id === taskId,
  )
  if (beschaffungMarketing) {
    return { title: beschaffungMarketing.title, path: practiceTaskPath(beschaffungMarketing) }
  }
  const abitur = listAbiturPracticeTasks().find((task) => task.id === taskId)
  if (abitur) {
    return { title: abitur.title, path: practiceTaskPath(abitur) }
  }
  return { path: `/ueben/aufgaben/${taskId}` }
}

export function practiceTaskPath(task: PracticeTask): string {
  return `/ueben/themen/${task.themeId}/${task.id}`
}

export function categoryByPath(pathname: string): UebenHubCategory | undefined {
  return UEBEN_HUB_CATEGORIES.find((category) => category.path === pathname)
}
