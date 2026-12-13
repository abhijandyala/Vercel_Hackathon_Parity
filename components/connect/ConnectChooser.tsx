'use client'

import { ArrowLeft, ArrowRight } from 'lucide-react'
import Link from 'next/link'

import { PLATFORMS, type Platform } from '@/lib/onboarding/platforms'
import { useWorkspace } from '@/lib/onboarding/workspace'

import { PlatformCard } from './PlatformCard'
import { canStartSetup } from './platformCopy'
import { NoAccountNote, useHydrated } from './parts'

const ORDER: Record<Platform['kind'], number> = { store: 0, source: 1, public: 2 }

/** Phase 5: pick a store platform (or a public URL), optionally add GitHub, then continue. */
export function ConnectChooser({ platforms = PLATFORMS }: { platforms?: readonly Platform[] }) {
  const ws = useWorkspace()
  const hydrated = useHydrated()
  const sorted = [...platforms].sort((a, b) => ORDER[a.kind] - ORDER[b.kind])
  const stores = sorted.filter((p) => p.kind === 'store')
  const others = sorted.filter((p) => p.kind !== 'store')
  const ready = canStartSetup(ws.connections)
  const onlyGithub = !ready && ws.connections.some((c) => c.status === 'connected')
  const byId = (p: Platform) => ws.connections.find((c) => c.platform === p.id)

  return (
    <div className="flex flex-col gap-8">
      {hydrated && !ws.account && <NoAccountNote />}

      <section aria-label="Store platforms">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          {stores.map((p) => (
            <li key={p.id}>
              <PlatformCard platform={p} connection={byId(p)} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Code and public pages" className="flex flex-col gap-3">
        <p className="text-[14px] text-ink-muted">
          No store account to connect? Add a public URL instead. GitHub is optional and sits beside
          a store, never in place of one.
        </p>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {others.map((p) => (
            <li key={p.id}>
              <PlatformCard platform={p} connection={byId(p)} />
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
        <Link href="/signup" className="pill pill-secondary">
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back
        </Link>
        <div className="flex flex-wrap items-center justify-end gap-4">
          <span id="continue-hint" className="text-[13px] text-ink-muted">
            {ready
              ? 'You can add more platforms later from Settings.'
              : onlyGithub
                ? 'GitHub alone has no store to check. Connect a store or add a public URL.'
                : 'Connect a store or add a public URL to continue.'}
          </span>
          {ready ? (
            <Link href="/setup" className="pill pill-primary">
              Continue to setup
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          ) : (
            <button
              type="button"
              disabled
              aria-describedby="continue-hint"
              className="pill pill-primary cursor-not-allowed opacity-50 hover:!scale-100"
            >
              Continue to setup
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
