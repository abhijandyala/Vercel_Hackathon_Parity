'use client'

import { PlugZap } from 'lucide-react'
import Link from 'next/link'

import { setDemoData, useWorkspace } from '@/lib/onboarding/workspace'

import { useDashboard } from '../DashboardProvider'
import { IconDot, Tile } from '../ui/Tile'

import { PriceTile, VisibilityTile } from './Charts'
import { Hero } from './Hero'
import { KeyNumbers } from './KeyNumbers'
import { NeedsYou } from './NeedsYou'
import { PriceChecksPanel } from './PriceChecksPanel'

/**
 * The overview, compact: the answer (do AI agents get the same price as shoppers?), what needs
 * me, the latest numbers, then (demo store only) 30 days of price checks. Without live results it shows one calm tile and
 * never sample data unless the merchant turns the demo store on.
 */
export function Overview() {
  const { state, status, demo } = useDashboard()
  if (status === 'unavailable' || state.events.length === 0) {
    return <NotLive unavailable={status === 'unavailable'} />
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Hero />
        <div className="flex flex-col gap-3">
          <NeedsYou />
          <KeyNumbers />
        </div>
      </div>
      {demo && <PriceChecksPanel />}
      <div className={`grid gap-3 ${demo ? 'lg:grid-cols-2' : ''}`}>
        <PriceTile />
        <VisibilityTile />
      </div>
    </div>
  )
}

/** One calm tile: why there is nothing yet, and what to do (including "Show demo data"). */
function NotLive({ unavailable }: { unavailable: boolean }) {
  const ws = useWorkspace()
  const store = ws.connections.find((c) => c.status === 'connected')
  const title = unavailable ? "Live checks aren't connected yet" : 'No store checked yet'
  const body = unavailable
    ? store
      ? `${store.displayName} is set up. Results appear once live checks connect.`
      : 'Connect a store to see its results here.'
    : 'Connect your store to run its first check.'
  const action =
    unavailable && store
      ? { href: '/dashboard/settings', label: 'View setup' }
      : { href: '/connect', label: 'Connect a store' }

  return (
    <Tile className="min-h-[240px]">
      <div className="flex flex-1 flex-col justify-end gap-3">
        <IconDot icon={PlugZap} />
        <div className="flex flex-col gap-1.5">
          <h2 className="text-[clamp(26px,2.4vw,34px)] leading-[1.15] font-medium tracking-[-0.025em] text-ink">
            {title}
          </h2>
          <p className="text-[15px] text-ink-muted">{body}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href={action.href} className="pill pill-sm pill-primary">
            {action.label}
          </Link>
          {unavailable && (
            <button
              type="button"
              onClick={() => setDemoData(true)}
              className="pill pill-sm pill-secondary"
            >
              Show demo data
            </button>
          )}
        </div>
      </div>
    </Tile>
  )
}
