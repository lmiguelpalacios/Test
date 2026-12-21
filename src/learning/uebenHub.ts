import type { LearningState } from '../types/learning'
import { buildPracticeCatalog, type PracticeTask } from './catalog'

export const UEBEN_HUB_PATH = '/ueben'
export const UEBEN_BUCHUNGSSAETZE_PATH = '/ueben/buchungssaetze'
export const UEBEN_ABSCHLUSS_PATH = '/ueben/abschluss'
export const UEBEN_KENNZAHLEN_PATH = '/ueben/kennzahlen'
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
      'T-Konten, GuV, Bilanz und der geführte Abschluss. Interaktive Abschlussaufgaben folgen im nächsten Schritt.',
    path: UEBEN_ABSCHLUSS_PATH,
    status: 'partial',
    statusLabel: 'Vorhandene Aufgaben · Ausbau folgt',
  },
  {
    id: 'kennzahlen',
    title: 'BWL-Kennzahlen',
    description:
      'Quoten, Liquidität und weitere Kennzahlen. Die Übungen kommen im nächsten Schritt.',
    path: UEBEN_KENNZAHLEN_PATH,
    status: 'upcoming',
    statusLabel: 'Bereit für den nächsten Schritt',
  },
  {
    id: 'thema-vorschlagen',
    title: 'Thema vorschlagen',
    description:
      'Fehlt ein Übungsthema? Der Vorschlagsweg wird im nächsten Schritt freigeschaltet.',
    path: UEBEN_THEMA_VORSCHLAGEN_PATH,
    status: 'upcoming',
    statusLabel: 'Bereit für den nächsten Schritt',
  },
]

const ABSCHLUSS_TYPES = new Set(['t_accounts', 'guv', 'bilanz', 'fall', 'close_accounts'])

export function isAbschlussPracticeTask(task: PracticeTask): boolean {
  if (ABSCHLUSS_TYPES.has(task.exerciseType)) return true
  if (task.themeId === 'komplex') return true
  return task.id === 'lt-13' || task.id === 'lt-14' || task.id === 'lt-15'
}

export function listAbschlussPracticeTasks(): PracticeTask[] {
  return buildPracticeCatalog().filter(isAbschlussPracticeTask)
}

export function countCompleted(
  tasks: readonly PracticeTask[],
  learning: LearningState,
): number {
  const done = new Set(
    learning.progress.filter((item) => item.completed).map((item) => item.taskId),
  )
  return tasks.filter((task) => done.has(task.id)).length
}

export function practiceTaskPath(task: PracticeTask): string {
  return `/ueben/themen/${task.themeId}/${task.id}`
}

export function categoryByPath(pathname: string): UebenHubCategory | undefined {
  return UEBEN_HUB_CATEGORIES.find((category) => category.path === pathname)
}
