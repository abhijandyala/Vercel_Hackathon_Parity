'use client'

import { createContext, useContext } from 'react'

import { useCase } from '@/lib/case/useCase'
import { DEMO_CASE_ID, DEMO_EVENTS, DEMO_STORE } from '@/lib/dashboard/demoData'
import {
  createFixtureFeed,
  createLiveFeed,
  createLiveFeedStub,
  type EventFeed,
} from '@/lib/feed/feed'
import { useWorkspace } from '@/lib/onboarding/workspace'

// The teammates' live case, when this deployment follows one (NEXT_PUBLIC_PARITY_CASE_ID).
// Otherwise the stub honestly reports "unavailable": a live view is never filled with sample data.
export const LIVE_CASE_ID = process.env.NEXT_PUBLIC_PARITY_CASE_ID || undefined
const LIVE_FEED = LIVE_CASE_ID ? createLiveFeed() : createLiveFeedStub()
// "Use demo store": labeled sample data (provenance "sample"), only when the merchant turns it on.
const DEMO_FEED = createFixtureFeed(DEMO_EVENTS)

export type ConnectedStore = { name: string; ref: string }

type Dashboard = ReturnType<typeof useCase> & {
  /** The store Person 3's connection returned, or null when none is connected. */
  store: ConnectedStore | null
  /** True while the dashboard shows the demo store's sample data. */
  demo: boolean
}

const DashboardContext = createContext<Dashboard | null>(null)

/**
 * One case for every dashboard page, fed by one feed. Generic: any case id, any store. Without
 * props it follows the workspace: the live feed, or the demo store's sample data when turned on.
 */
export function DashboardProvider({
  children,
  feed,
  caseId,
  initial,
  store,
}: {
  children: React.ReactNode
  feed?: EventFeed
  caseId?: string
  initial?: readonly unknown[]
  store?: ConnectedStore | null
}) {
  const ws = useWorkspace()
  const demo = !feed && Boolean(ws.demoData)
  const props = demo
    ? { feed: DEMO_FEED, caseId: DEMO_CASE_ID, initial: DEMO_EVENTS, store: DEMO_STORE }
    : {
        feed: feed ?? LIVE_FEED,
        caseId: caseId ?? LIVE_CASE_ID ?? 'live',
        initial: initial ?? [],
        store: store ?? null,
      }

  // Keyed so switching between live and demo starts a fresh case.
  return (
    <CaseProvider key={demo ? 'demo' : 'live'} {...props} demo={demo}>
      {children}
    </CaseProvider>
  )
}

function CaseProvider({
  children,
  feed,
  caseId,
  initial,
  store,
  demo,
}: {
  children: React.ReactNode
  feed: EventFeed
  caseId: string
  initial: readonly unknown[]
  store: ConnectedStore | null
  demo: boolean
}) {
  const value = useCase(feed, caseId, initial)

  return (
    <DashboardContext.Provider value={{ ...value, store, demo }}>
      {children}
    </DashboardContext.Provider>
  )
}

export function useDashboard(): Dashboard {
  const value = useContext(DashboardContext)
  if (!value) {
    throw new Error('useDashboard must be used inside <DashboardProvider>')
  }

  return value
}
