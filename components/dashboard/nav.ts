import {
  BookOpenText,
  LayoutDashboard,
  ListChecks,
  ScanSearch,
  Settings,
  Wrench,
} from 'lucide-react'

/** The dashboard's places, grouped the way a store owner uses them. Onboarding lives outside. */
export const DASHBOARD_NAV = [
  { segment: null, href: '/dashboard', label: 'Overview', icon: LayoutDashboard, group: 'Monitor' },
  {
    segment: 'checks',
    href: '/dashboard/checks',
    label: 'Price checks',
    icon: ListChecks,
    group: 'Monitor',
  },
  {
    segment: 'discovery',
    href: '/dashboard/discovery',
    label: 'AI agents',
    icon: ScanSearch,
    group: 'Monitor',
  },
  { segment: 'fixes', href: '/dashboard/fixes', label: 'Fixes', icon: Wrench, group: 'Act' },
  {
    segment: 'cases',
    href: '/dashboard/cases',
    label: 'Real cases',
    icon: BookOpenText,
    group: 'Learn',
  },
  {
    segment: 'settings',
    href: '/dashboard/settings',
    label: 'Settings',
    icon: Settings,
    group: 'Account',
  },
] as const

export type NavItem = (typeof DASHBOARD_NAV)[number]
export const NAV_GROUPS = ['Monitor', 'Act', 'Learn'] as const
