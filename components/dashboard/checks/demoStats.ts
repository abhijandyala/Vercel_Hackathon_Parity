import { DEMO_DAYS, DEMO_RUNS, SHOPPERS, type Shopper } from '@/lib/dashboard/demoHistory'

/** Sample-only numbers for the demo store, computed from the fixed demo history. */

const day = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`)

/** "2026-11-14" → "Nov 14". */
export function shortDate(iso: string): string {
  return day(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

/** "2026-11-14" → "Sat, Nov 14". */
export function longDate(iso: string): string {
  return day(iso).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

/** "2026-12-13T19:42:00Z" → "Dec 13, 7:42 PM". */
export function when(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  })
}

export const dayTotal = (i: number) => SHOPPERS.reduce((sum, s) => sum + DEMO_DAYS[i]!.checks[s], 0)

export function demoTotals() {
  const checks = DEMO_DAYS.reduce((sum, _, i) => sum + dayTotal(i), 0)
  const mismatches = DEMO_DAYS.reduce((sum, d) => sum + d.mismatches, 0)
  const byShopper = Object.fromEntries(
    SHOPPERS.map((s) => [s, DEMO_DAYS.reduce((sum, d) => sum + d.checks[s], 0)]),
  ) as Record<Shopper, number>
  const avgS = Math.round(DEMO_RUNS.reduce((sum, r) => sum + r.durationS, 0) / DEMO_RUNS.length)

  return {
    checks,
    mismatches,
    matchRate: ((checks - mismatches) / checks) * 100,
    avgS,
    byShopper,
  }
}

/** The days the sample price gap was open (Dec 3 – Dec 11), as indexes into DEMO_DAYS. */
export function gapWindow(): { from: number; to: number } {
  const from = DEMO_DAYS.findIndex((d) => d.date === '2026-12-03')
  const to = DEMO_DAYS.findIndex((d) => d.date === '2026-12-11')

  return { from, to }
}
