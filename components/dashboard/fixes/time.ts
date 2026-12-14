'use client'

import { useSyncExternalStore } from 'react'

/** The moment the demo store's sample history is drawn against, so "2 days ago" never drifts. */
export const DEMO_NOW = Date.parse('2026-12-13T20:00:00Z')

const SHORT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
})

/** "Dec 12, 21:14", in UTC so server and client agree. */
export function shortAt(iso: string): string {
  return SHORT.format(new Date(iso))
}

/** "just now", "12m ago", "2h ago", "2 days ago", "3 weeks ago". */
export function relativeTime(iso: string, now: number): string {
  const s = Math.round((now - Date.parse(iso)) / 1000)
  if (s < 60) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.round(h / 24)
  if (d < 14) return d === 1 ? 'yesterday' : `${d} days ago`
  return `${Math.round(d / 7)} weeks ago`
}

/** "18m", "4h 12m", "2d 3h". */
export function formatDuration(ms: number): string {
  const m = Math.round(ms / 60_000)
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  if (h < 48) return m % 60 ? `${h}h ${m % 60}m` : `${h}h`
  const d = Math.floor(h / 24)
  return h % 24 ? `${d}d ${h % 24}h` : `${d}d`
}

/** The current minute, but only on the client, so server and client render the same first. */
export function useNow(): number | undefined {
  return useSyncExternalStore(subscribe, minute, () => undefined)
}

const minute = () => Math.floor(Date.now() / 60_000) * 60_000

function subscribe(onChange: () => void) {
  const id = setInterval(onChange, 30_000)
  return () => clearInterval(id)
}
