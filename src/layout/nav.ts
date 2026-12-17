import {
  BookMarked,
  BookOpen,
  ClipboardList,
  LayoutDashboard,
  LineChart,
  PencilLine,
  type LucideIcon,
} from 'lucide-react'
import type { NavItemId } from '../types'

export interface NavItem {
  id: NavItemId
  label: string
  path: string
  icon: LucideIcon
}

/** Hauptnavigation der FiBu-Lernplattform. ERP-Routen bleiben erreichbar, aber unsichtbar. */
export const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', path: '/', icon: LayoutDashboard },
  { id: 'lernen', label: 'Lernen', path: '/lernen', icon: BookOpen },
  { id: 'ueben', label: 'Üben', path: '/ueben', icon: PencilLine },
  { id: 'konten', label: 'Konten', path: '/konten', icon: BookMarked },
  { id: 'journal', label: 'Journal', path: '/journal', icon: ClipboardList },
  { id: 'fortschritt', label: 'Fortschritt', path: '/fortschritt', icon: LineChart },
]
