'use client'

import { Store } from 'lucide-react'
import Link from 'next/link'

import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { currentRequest } from '@/lib/case/selectors'
import { currentRevision } from '@/lib/dashboard/selectors'
import { platformById } from '@/lib/onboarding/platforms'
import { useWorkspace } from '@/lib/onboarding/workspace'

import { useDashboard } from './DashboardProvider'

const FEED_WORDS = {
  connected: 'Up to date',
  reconnecting: 'Reconnecting…',
  unavailable: 'Live checks not connected',
} as const

/** Which store, which revision, and where the evidence comes from: always in view. */
export function DashboardTopBar() {
  const { state, status, provenance, store: liveStore } = useDashboard()
  const { connections } = useWorkspace()
  // No store from the live feed: fall back to the workspace's first connected platform (a demo
  // connection today, labeled as such).
  const linked = connections.find((c) => c.status === 'connected')
  const store =
    liveStore ??
    (linked
      ? {
          name: linked.displayName,
          ref: `${platformById(linked.platform)?.name ?? linked.platform}${linked.demo ? ' · Demo connection' : ''}`,
        }
      : null)
  const request = currentRequest(state)
  const revision = currentRevision(state)

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-white px-5 py-3 lg:px-8">
      <span className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-[14px] bg-[#eef5fc] text-accent">
          <Store aria-hidden="true" className="h-4 w-4" />
        </span>
        {store ? (
          <span className="flex flex-col leading-tight">
            <span className="text-[14px] font-semibold text-ink">{store.name}</span>
            <span className="font-mono text-[11px] text-ink-muted">{store.ref}</span>
          </span>
        ) : (
          <span className="flex flex-col leading-tight">
            <span className="text-[14px] font-semibold text-ink">No store connected</span>
            <Link href="/connect" className="link-dotted text-[12px] text-ink-muted">
              Connect a store
            </Link>
          </span>
        )}
      </span>
      {request && (
        <span className="hidden items-center gap-2 font-mono text-[11px] text-ink-muted sm:flex">
          <span className="rounded-[6px] bg-[#f3f3f3] px-2 py-1">
            {request.data.variant} · {request.data.market} · {request.data.currency}
          </span>
          <span className="rounded-[6px] bg-[#f3f3f3] px-2 py-1">
            Rules {request.data.snapshot}
          </span>
        </span>
      )}
      <span className="ml-auto flex items-center gap-3">
        {revision && (
          <span className="flex h-7 items-center gap-1.5 rounded-[6px] bg-[#f0f6fb] px-2.5 font-mono text-[12px] font-medium text-[#262c2e]">
            <span className="h-[7px] w-[7px] bg-[#126bbe]" />
            Revision {revision}
          </span>
        )}
        <span
          className={`flex items-center gap-1.5 text-[12px] ${status === 'connected' ? 'text-ink-muted' : 'text-ink-soft'}`}
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${status === 'connected' ? 'bg-[#34c759]' : status === 'reconnecting' ? 'bg-[#f59e0b]' : 'bg-[#bbbbbb]'}`}
          />
          {FEED_WORDS[status]}
        </span>
        <ProvenanceBadge provenance={provenance} />
      </span>
    </div>
  )
}
