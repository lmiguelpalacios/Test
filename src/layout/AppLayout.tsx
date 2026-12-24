import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { UltraGrantNotice } from '../components/UltraGrantNotice'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="app-shell">
      <div className="app-atmosphere" aria-hidden />
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="app-main">
        <Topbar onMenuClick={() => setSidebarOpen(true)} />
        <main className="app-content">
          <UltraGrantNotice />
          <Outlet />
        </main>
      </div>
    </div>
  )
}
