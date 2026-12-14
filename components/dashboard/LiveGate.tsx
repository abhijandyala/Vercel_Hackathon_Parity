'use client'

import { useDashboard } from './DashboardProvider'
import { EmptyState } from './States'
import { UnavailableState } from './UnavailableState'

/**
 * Shows a live section only when there is a live case. Otherwise it says why: the feed is not
 * connected yet, or nothing has been checked. It never falls back to sample data.
 */
export function LiveGate({ children }: { children: React.ReactNode }) {
  const { state, status } = useDashboard()
  if (status === 'unavailable') {
    return <UnavailableState />
  }
  if (state.events.length === 0) {
    return <EmptyState />
  }

  return <>{children}</>
}

/** The opposite of LiveGate: content for while there are no live results (explainers, cases). */
export function WhenNotLive({ children }: { children: React.ReactNode }) {
  const { state, status } = useDashboard()
  if (status !== 'unavailable' && state.events.length > 0) {
    return null
  }

  return <>{children}</>
}
