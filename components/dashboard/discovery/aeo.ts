import { DEMO_NOW } from '@/lib/aeo/source'

import type { AeoAssistant, AeoSnapshot } from '@/lib/aeo/types'

export const signed = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n)} pts`

/** Points gained since the first tracked week. */
export const gain = (a: AeoAssistant) => (a.weekly.at(-1) ?? 0) - (a.weekly[0] ?? 0)

const avg = (xs: number[]) =>
  xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : 0

/** Average across all assistants: mention share now, its gain, right-price share, weekly line. */
export function overall(s: AeoSnapshot) {
  const weekly = s.weeks.map((_, i) => avg(s.assistants.map((a) => a.weekly[i] ?? 0)))
  return {
    mentionRate: weekly.at(-1) ?? 0,
    gain: (weekly.at(-1) ?? 0) - (weekly[0] ?? 0),
    rightPriceRate: avg(s.assistants.map((a) => a.rightPriceRate)),
    weekly,
  }
}

/** "just now", "5m ago", "2h ago", "3d ago". */
export function ago(iso: string | null, now = DEMO_NOW): string {
  if (!iso) return 'never'
  const mins = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  if (mins < 60 * 24) return `${Math.round(mins / 60)}h ago`
  return `${Math.round(mins / 60 / 24)}d ago`
}

/** "2026-12-12" → "Dec 12". */
export function shortDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}
