'use client'

import Link from 'next/link'
import { useSelectedLayoutSegment } from 'next/navigation'

import { platformById } from '@/lib/onboarding/platforms'
import { useWorkspace } from '@/lib/onboarding/workspace'

import { LIVE_CASE_ID, useDashboard } from './DashboardProvider'
import { DASHBOARD_NAV } from './nav'
import { RunCheckButton } from './RunCheckButton'

const FEED_WORDS = {
  connected: 'Up to date',
  reconnecting: 'Reconnecting…',
  unavailable: 'Live checks not connected',
} as const

const FEED_DOT = {
  connected: 'bg-[#34c759]',
  reconnecting: 'bg-[#f59e0b]',
  unavailable: 'bg-[#bbbbbb]',
} as const

/** Which store, and whether its live checks are flowing: always in view. */
export function DashboardTopBar() {
  const { status, store: liveStore, demo } = useDashboard()
  const { connections } = useWorkspace()
  // The store's own name and its platform in plain words; never an internal reference.
  const linked = connections.find((c) => c.status === 'connected')
  const platform = linked ? (platformById(linked.platform)?.name ?? linked.platform) : undefined
  // Live checks run on the team's test store, not the merchant's connection: say so plainly.
  const liveTestStore = !demo && LIVE_CASE_ID && status !== 'unavailable'
  const store = liveTestStore
    ? { name: 'Parity test store', note: "Live checks run on the team's test store" }
    : liveStore || linked
      ? {
          name: liveStore?.name ?? linked!.displayName,
          note: [platform, linked?.demo ? 'Demo connection' : undefined]
            .filter(Boolean)
            .join(' · '),
        }
      : null

  const segment = useSelectedLayoutSegment()
  const page = DASHBOARD_NAV.find((i) => i.segment === segment)?.label

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-white/70 bg-white/50 px-3 py-3 backdrop-blur sm:px-4 lg:px-5">
      {store ? (
        <>
          <span className="text-[14px] font-semibold text-ink">{store.name}</span>
          {store.note && <span className="text-[12px] text-ink-muted lg:hidden">{store.note}</span>}
          {page && (
            <span className="hidden items-center gap-3 text-[14px] text-ink-soft lg:flex">
              <span aria-hidden="true" className="text-ink-faint">
                /
              </span>
              {page}
            </span>
          )}
        </>
      ) : (
        <>
          <span className="text-[14px] font-semibold text-ink">No store connected</span>
          <Link href="/connect" className="link-dotted text-[12px] text-ink-muted">
            Connect a store
          </Link>
        </>
      )}
      <span className="ml-auto flex items-center gap-1.5 text-[12px] text-ink-muted lg:invisible">
        <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${FEED_DOT[status]}`} />
        {demo ? 'Showing sample data' : FEED_WORDS[status]}
      </span>
      <RunCheckButton />
    </div>
  )
}
