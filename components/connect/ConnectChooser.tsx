'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'

import { startDemoStore } from '@/components/dashboard/demoStore'
import { PLATFORMS, type Platform } from '@/lib/onboarding/platforms'
import { useWorkspace } from '@/lib/onboarding/workspace'

import { PlatformCard } from './PlatformCard'
import { canStartSetup } from './platformCopy'
import { NoAccountNote, useHydrated } from './parts'

/** Phase 5: pick a store platform (or a public URL), optionally add GitHub, then continue. */
export function ConnectChooser({ platforms = PLATFORMS }: { platforms?: readonly Platform[] }) {
  const ws = useWorkspace()
  const router = useRouter()
  const hydrated = useHydrated()
  const stores = platforms.filter((p) => p.kind === 'store')
  const others = (['public', 'source'] as const).flatMap((k) =>
    platforms.filter((p) => p.kind === k),
  )
  const ready = canStartSetup(ws.connections)
  const onlyGithub = !ready && ws.connections.some((c) => c.status === 'connected')
  const byId = (p: Platform) => ws.connections.find((c) => c.platform === p.id)

  return (
    <div className="flex flex-1 flex-col gap-8">
      {hydrated && !ws.account && <NoAccountNote />}

      {/* The store row grows to fill the screen, so the footer sits at the bottom, not mid-page. */}
      <section aria-label="Store platforms" className="flex flex-1 flex-col">
        <ul className="grid min-h-[280px] flex-1 gap-4 sm:grid-cols-3">
          {stores.map((p) => (
            <li key={p.id}>
              <PlatformCard platform={p} connection={byId(p)} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Other ways in" className="flex flex-col gap-3">
        <p className="text-[14px] text-ink-muted">No store account? Add a public URL.</p>
        <ul className="grid gap-4 sm:grid-cols-2">
          {others.map((p) => (
            <li key={p.id}>
              <PlatformCard platform={p} connection={byId(p)} compact />
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
        <div className="flex items-center gap-5">
          <Link href="/signup" className="pill pill-secondary">
            Back
          </Link>
          <Link
            href="/dashboard"
            className="link-dotted text-[14px] font-medium text-ink-soft hover:text-ink"
          >
            Skip for now
          </Link>
          <button
            type="button"
            onClick={() => {
              startDemoStore()
              router.push('/dashboard')
            }}
            className="pill pill-sm pill-secondary"
          >
            Use demo store
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-4">
          {!ready && (
            <span id="continue-hint" className="text-[13px] text-ink-muted">
              {onlyGithub
                ? 'GitHub alone has no store to check.'
                : 'Connect a store or add a public URL.'}
            </span>
          )}
          {ready ? (
            <Link href="/setup" className="pill pill-primary">
              Continue to setup
            </Link>
          ) : (
            <button
              type="button"
              disabled
              aria-describedby="continue-hint"
              className="pill pill-primary cursor-not-allowed opacity-50 hover:!scale-100"
            >
              Continue to setup
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
