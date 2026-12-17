import { Outlet } from 'react-router-dom'
import { LearningOverview } from '../components/lernmodus/LearningOverview'
import { LearningTaskDetail } from '../components/lernmodus/LearningTaskDetail'

export function UebenLayout() {
  return <Outlet />
}

export function UebenOverviewPage() {
  return <LearningOverview />
}

export function UebenTaskPage() {
  return <LearningTaskDetail />
}
