import { Outlet } from 'react-router-dom'
import { UebenOverview } from '../components/ueben/UebenOverview'
import { UebenThemePage } from '../components/ueben/UebenThemePage'
import { UebenTaskPage as CatalogTaskPage } from '../components/ueben/UebenTaskPage'
import { LearningTaskDetail } from '../components/lernmodus/LearningTaskDetail'

export function UebenLayout() {
  return <Outlet />
}

export function UebenOverviewPage() {
  return <UebenOverview />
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
