'use client'

import { setDemoData } from '@/lib/onboarding/workspace'

import { useDashboard } from './DashboardProvider'
import { DashboardTopBar } from './DashboardTopBar'

/** While demo data is on, one plain bar says so on every page, with a way to turn it off. */
function DemoBanner() {
  const { demo } = useDashboard()
  if (!demo) {
    return null
  }

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f1d9a6] bg-[#fff8e8] px-3 py-2.5 text-[14px] text-[#6b4b0f] sm:px-4 lg:px-5"
    >
      <span>
        <strong className="font-medium">Sample data.</strong> A demo store, not your results.
      </span>
      <button
        type="button"
        onClick={() => setDemoData(false)}
        className="font-medium underline decoration-dotted underline-offset-2 hover:text-ink"
      >
        Turn off
      </button>
    </div>
  )
}

/** The top bar plus the content column, shared by every dashboard page. */
export function DashboardFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <DashboardTopBar />
      <DemoBanner />
      <div className="w-full px-3 py-5 sm:px-4 lg:px-5 lg:py-6">{children}</div>
    </div>
  )
}
