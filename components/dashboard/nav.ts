import {
  BookOpenText,
  LayoutDashboard,
  ListChecks,
  ScanSearch,
  Settings,
  Wrench,
} from 'lucide-react'

/** Six places, in the order a merchant needs them. Onboarding (account, connect, setup) lives outside. */
export const DASHBOARD_NAV = [
  { segment: null, href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { segment: 'checks', href: '/dashboard/checks', label: 'Checks', icon: ListChecks },
  { segment: 'fixes', href: '/dashboard/fixes', label: 'Fixes', icon: Wrench },
  { segment: 'discovery', href: '/dashboard/discovery', label: 'AI visibility', icon: ScanSearch },
  { segment: 'cases', href: '/dashboard/cases', label: 'Cases', icon: BookOpenText },
  { segment: 'settings', href: '/dashboard/settings', label: 'Settings', icon: Settings },
] as const
