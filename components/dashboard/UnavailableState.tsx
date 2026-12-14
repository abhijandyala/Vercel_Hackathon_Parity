'use client'

import { setDemoData, useWorkspace } from '@/lib/onboarding/workspace'

import { StatePanel } from './States'

/** Opt-in, labeled sample data so every screen can be seen filled in. */
function ShowDemo() {
  return (
    <button type="button" onClick={() => setDemoData(true)} className="pill pill-sm pill-secondary">
      Show demo data
    </button>
  )
}

/**
 * The live feed is not wired yet. One plain panel, never sample data unless the merchant asks
 * for it, and "Connect a store" only when no store is connected.
 */
export function UnavailableState() {
  const ws = useWorkspace()
  const store = ws.connections.find((c) => c.status === 'connected')

  return store ? (
    <StatePanel
      title="Live checks aren't connected yet"
      body={`${store.displayName} is set up. Results appear once the verifier connects.`}
      href="/dashboard/settings"
      cta="View setup"
      extra={<ShowDemo />}
    />
  ) : (
    <StatePanel
      title="Live checks aren't connected yet"
      body="Connect a store to see its results here."
      href="/connect"
      cta="Connect a store"
      extra={<ShowDemo />}
    />
  )
}
