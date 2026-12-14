'use client'

import { useState } from 'react'

import { liveRunRequest } from '@/lib/live/runCheck'

import { LIVE_CASE_ID, useDashboard } from './DashboardProvider'

/**
 * "Run a check": asks the live services to shop the store again. Shown only when this deployment
 * follows a live case and the feed is reachable; never in demo mode.
 */
export function RunCheckButton() {
  const { state, status, send, demo } = useDashboard()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  if (demo || !LIVE_CASE_ID || status === 'unavailable') {
    return null
  }

  async function run() {
    if (busy) {
      return
    }
    setBusy(true)
    setNote(null)
    const message = liveRunRequest(LIVE_CASE_ID!, state.events, crypto.randomUUID())
    const sent = await send(message)
    setBusy(false)
    setNote(
      sent.ok
        ? 'Check started. Results appear here in about a minute.'
        : "Couldn't start the check. Try again.",
    )
  }

  return (
    <span className="flex items-center gap-2">
      {note && (
        <span role="status" className="text-[12px] text-ink-muted">
          {note}
        </span>
      )}
      <button
        type="button"
        onClick={run}
        disabled={busy}
        className="inline-flex h-8 items-center rounded-full bg-accent px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-brand-deep disabled:opacity-60"
      >
        {busy ? 'Starting…' : 'Run a check'}
      </button>
    </span>
  )
}
