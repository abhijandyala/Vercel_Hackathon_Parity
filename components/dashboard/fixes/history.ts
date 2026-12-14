import type { DemoFix, FixStatus } from '@/lib/dashboard/demoHistory'

import { formatDuration } from './time'

export const STATUS_LABEL: Record<FixStatus, string> = {
  awaiting: 'Awaiting',
  approved: 'Approved',
  live: 'Live',
  rejected: 'Rejected',
  failed: 'Failed',
}

export const FILTERS: ('all' | FixStatus)[] = ['all', 'approved', 'live', 'rejected', 'failed']

const shipped = (f: DemoFix) => f.status === 'approved' || f.status === 'live'

/** From "Problem found" to the last passing test on a copy, for one fix. */
export function timeToFix(fix: DemoFix): number | undefined {
  const start = fix.steps[0]
  const tested = fix.steps.filter((s) => s.ok && s.label === 'Tested on a copy').at(-1)
  if (!start || !tested) return undefined
  return Date.parse(tested.at) - Date.parse(start.at)
}

export type HistoryStats = {
  proposed: number
  approved: number
  live: number
  avgTimeToFix?: string
  corrected: number
  /** Agent price gap closed by approved or live fixes, in cents. */
  closedCents: number
}

/** The four numbers above the fix history. */
export function historyStats(fixes: DemoFix[]): HistoryStats {
  const done = fixes.filter(shipped)
  const times = done.map(timeToFix).filter((t): t is number => t !== undefined)
  const corrected = done.filter((f) => f.before !== f.after)

  return {
    proposed: fixes.length,
    approved: done.length,
    live: fixes.filter((f) => f.status === 'live').length,
    avgTimeToFix: times.length
      ? formatDuration(times.reduce((a, b) => a + b, 0) / times.length)
      : undefined,
    corrected: corrected.length,
    closedCents: corrected.reduce((sum, f) => sum + Math.abs(f.before - f.after), 0),
  }
}
