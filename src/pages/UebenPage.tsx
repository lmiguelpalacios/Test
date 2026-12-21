import { Outlet } from 'react-router-dom'
import { UebenHub } from '../components/ueben/UebenHub'
import { UebenOverview } from '../components/ueben/UebenOverview'
import { UebenAbschlussHub } from '../components/ueben/UebenAbschlussHub'
import { UebenKennzahlenHub } from '../components/ueben/UebenKennzahlenHub'
import { UebenThemaVorschlagen } from '../components/ueben/UebenThemaVorschlagen'
import { UebenThemePage } from '../components/ueben/UebenThemePage'
import { UebenTaskPage as CatalogTaskPage } from '../components/ueben/UebenTaskPage'
import { LearningTaskDetail } from '../components/lernmodus/LearningTaskDetail'

export function UebenLayout() {
  return <Outlet />
}

export function UebenOverviewPage() {
  return <UebenHub />
}

export function UebenBuchungssaetzePage() {
  return <UebenOverview />
}

export function UebenAbschlussPage() {
  return <UebenAbschlussHub />
}

export function UebenKennzahlenPage() {
  return <UebenKennzahlenHub />
}

export function UebenThemaVorschlagenPage() {
  return <UebenThemaVorschlagen />
}

export function UebenThemeOverviewPage() {
  return <UebenThemePage />
}

/** Katalogaufgabe (ex-* und themengebundene lt-*). */
export function UebenCatalogTaskPage() {
  return <CatalogTaskPage />
}

/** Legacy-Route /ueben/aufgaben/:taskId — Demo lt-* Detail. */
export function UebenTaskPage() {
  return <LearningTaskDetail />
}
