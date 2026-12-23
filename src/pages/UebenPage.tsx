import { Outlet } from 'react-router-dom'
import { UebenSearch } from '../components/search/UebenSearch'
import { UebenHub } from '../components/ueben/UebenHub'
import { UebenOverview } from '../components/ueben/UebenOverview'
import { UebenAbschlussHub } from '../components/ueben/UebenAbschlussHub'
import { AbschlussExercisePage } from '../components/ueben/AbschlussExercisePage'
import { UebenKennzahlenHub } from '../components/ueben/UebenKennzahlenHub'
import { KennzahlenExercisePage } from '../components/ueben/KennzahlenExercisePage'
import { UebenKlrHub } from '../components/ueben/UebenKlrHub'
import { UebenInvestitionHub } from '../components/ueben/UebenInvestitionHub'
import { UebenBeschaffungMarketingHub } from '../components/ueben/UebenBeschaffungMarketingHub'
import { UebenAbiturHub } from '../components/ueben/UebenAbiturHub'
import { UebenThemaVorschlagen } from '../components/ueben/UebenThemaVorschlagen'
import { UebenThemePage } from '../components/ueben/UebenThemePage'
import { UebenTaskPage as CatalogTaskPage } from '../components/ueben/UebenTaskPage'
import { LearningTaskDetail } from '../components/lernmodus/LearningTaskDetail'

export function UebenLayout() {
  return (
    <>
      <div className="ueben-search-slot">
        <UebenSearch />
      </div>
      <Outlet />
    </>
  )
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

export function UebenAbschlussTaskPage() {
  return <AbschlussExercisePage />
}

export function UebenKennzahlenPage() {
  return <UebenKennzahlenHub />
}

export function UebenKennzahlenTaskPage() {
  return <KennzahlenExercisePage />
}

export function UebenKlrPage() {
  return <UebenKlrHub />
}

export function UebenInvestitionFinanzierungPage() {
  return <UebenInvestitionHub />
}

export function UebenBeschaffungMarketingPage() {
  return <UebenBeschaffungMarketingHub />
}

export function UebenAbiturPage() {
  return <UebenAbiturHub />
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
