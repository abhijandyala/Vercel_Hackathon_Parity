'use client'

import { createContext, useContext } from 'react'

import { useCase } from '@/lib/case/useCase'
import { createLiveFeedStub, type EventFeed } from '@/lib/feed/feed'

// The teammates' live feed. Until Phase 8 wires it, the stub honestly reports "unavailable":
// the dashboard never fills a live view with sample data.
const LIVE_FEED = createLiveFeedStub()

export type ConnectedStore = { name: string; ref: string }

type Dashboard = ReturnType<typeof useCase> & {
  /** The store Person 3's connection returned, or null when none is connected. */
  store: ConnectedStore | null
}

const DashboardContext = createContext<Dashboard | null>(null)

/** One live case for every dashboard page, fed by one feed. Generic: any case id, any store. */
export function DashboardProvider({
  children,
  feed = LIVE_FEED,
  caseId = 'live',
  initial = [],
  store = null,
}: {
  children: React.ReactNode
  feed?: EventFeed
  caseId?: string
  initial?: readonly unknown[]
  store?: ConnectedStore | null
}) {
  const value = useCase(feed, caseId, initial)

  return (
    <DashboardContext.Provider value={{ ...value, store }}>{children}</DashboardContext.Provider>
  )
}

export function useDashboard(): Dashboard {
  const value = useContext(DashboardContext)
  if (!value) {
    throw new Error('useDashboard must be used inside <DashboardProvider>')
  }

  return value
}
