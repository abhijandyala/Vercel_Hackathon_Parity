import { quoteGap, type CheckPoint } from '@/lib/dashboard/selectors'
import type { Status } from '@/lib/design/status'

export type CheckLabel = { short: string; long: string }

const ORDINAL = ['First', 'Second', 'Third', 'Fourth', 'Fifth']

/**
 * Plain names for checks, never revision codes: the baseline is "Before the fix", retests are
 * "First try", "Second try"…, and the newest retest that passed is "After the fix".
 */
export function checkLabels(points: CheckPoint[]): Map<string, CheckLabel> {
  const out = new Map<string, CheckLabel>()
  const retests = points.filter((p) => p.kind === 'retest')
  let tries = 0
  for (const p of points) {
    if (p.kind === 'baseline') {
      out.set(p.event_id, { short: 'Before', long: 'Before the fix' })
      continue
    }
    tries += 1
    if (p === retests.at(-1) && p.status === 'pass') {
      out.set(p.event_id, { short: 'After', long: 'After the fix' })
      continue
    }
    const word = ORDINAL[tries - 1]
    const name = word ? `${word} try` : `Try ${tries}`
    out.set(p.event_id, { short: name, long: name })
  }

  return out
}

export function labelOf(points: CheckPoint[], point: CheckPoint): CheckLabel {
  return checkLabels(points).get(point.event_id) ?? { short: 'Check', long: 'Check' }
}

/** "new" → "New customers". */
export function cohortName(cohort: string): string {
  return `${cohort.charAt(0).toUpperCase()}${cohort.slice(1)} customers`
}

/**
 * Pass or fail for one customer group on one check, read from the quotes the verifier sent: a
 * group fails when either path was quoted away from what it should pay. Blocked and review
 * checks keep their own status.
 */
export function cohortVerdict(point: CheckPoint, cohort: string): Status {
  if (point.status === 'blocked' || point.status === 'review') {
    return point.status
  }
  const gaps = (['browser', 'agent'] as const).map((path) => quoteGap(point, cohort, path))
  if (gaps.every((g) => g === undefined)) {
    return 'notReached'
  }

  return gaps.some((g) => g !== undefined && g !== 0) ? 'fail' : 'pass'
}

/** The newest check under the current rules (or the newest at all). */
export function latestPoint(points: CheckPoint[]): CheckPoint | undefined {
  return points.filter((p) => !p.isHistorical).at(-1) ?? points.at(-1)
}
