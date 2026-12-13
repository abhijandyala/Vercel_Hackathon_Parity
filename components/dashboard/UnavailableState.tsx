'use client'

import { CloudOff } from 'lucide-react'
import Link from 'next/link'

import { useWorkspace } from '@/lib/onboarding/workspace'

/**
 * The live feed is down or not wired yet. Say so plainly, never fall back to sample data, and only
 * offer "Connect a store" when no store is connected.
 */
export function UnavailableState() {
  const ws = useWorkspace()
  const store = ws.connections.find((c) => c.status === 'connected')

  return (
    <section className="flex flex-col items-start gap-4 rounded-[24px] border border-black/[0.06] bg-white p-7 shadow-[0_1px_2px_rgba(0,0,0,.04),0_16px_40px_rgba(0,0,0,.06)]">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ink text-white">
        <CloudOff aria-hidden="true" className="h-5 w-5" />
      </span>
      <div className="flex max-w-[640px] flex-col gap-1.5">
        <h2 className="text-[20px] font-medium tracking-[-0.015em] text-ink">
          Live checks aren&apos;t connected yet
        </h2>
        <p className="text-[15px] leading-[22px] text-ink-muted">
          {store
            ? `${store.displayName} is connected and your first check is set up. Results appear here once the verifier is connected. Parity never fills this space with sample data.`
            : 'Your store’s results appear here once a store and the verifier are connected. Parity never fills this space with sample data.'}
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        {store ? (
          <Link href="/dashboard/settings" className="pill pill-sm pill-primary">
            View your setup
          </Link>
        ) : (
          <Link href="/connect" className="pill pill-sm pill-primary">
            Connect a store
          </Link>
        )}
        <Link href="/dashboard/cases" className="pill pill-sm pill-secondary">
          See documented cases
        </Link>
      </div>
    </section>
  )
}
