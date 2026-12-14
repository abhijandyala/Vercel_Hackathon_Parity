import { currentAttempt, issue } from '@/lib/case/selectors'
import type { CaseState } from '@/lib/case/reducer'
import { cohorts, quoteGap, type CheckPoint } from '@/lib/dashboard/selectors'
import { beforeAfter } from '@/lib/dashboard/views'

export type FixState = 'none' | 'preparing' | 'testing' | 'passed' | 'failed' | 'blocked' | 'review'

/** Where the current fix stands, in the words the Fixes page uses. */
export function fixState(state: CaseState): FixState {
  if (!issue(state)) {
    return 'none'
  }
  switch (currentAttempt(state)?.stage) {
    case undefined:
    case 'claimed':
      return 'preparing'
    case 'preview_ready':
      return 'testing'
    case 'verified':
      return 'passed'
    case 'retest_failed':
      return 'failed'
    case 'retest_blocked':
      return 'blocked'
    case 'retest_review':
      return 'review'
  }
}

export const FIX_STATUS: Record<FixState, string> = {
  none: 'Nothing to fix',
  preparing: 'A fix is being prepared',
  testing: 'Fix is being checked again',
  passed: 'Checked again: prices match',
  failed: 'Retest failed: prices still differ',
  blocked: "The check couldn't finish",
  review: 'The check needs a closer look',
}

export type Problem = {
  cohort: string
  path: 'agent' | 'browser'
  before?: number
  after?: number
  expected?: number
}

const pathKey = (path: 'agent' | 'browser') => (path === 'agent' ? 'agent_cents' : 'browser_cents')

/** The biggest price gap the first check found, and that same price on the newest retest. */
export function mainProblem(state: CaseState): Problem | undefined {
  const { before, after } = beforeAfter(state)
  if (!before) {
    return undefined
  }
  let best: { cohort: string; path: 'agent' | 'browser'; gap: number } | undefined
  for (const cohort of cohorts(state)) {
    for (const path of ['agent', 'browser'] as const) {
      const gap = quoteGap(before, cohort, path)
      if (gap !== undefined && gap !== 0 && (!best || Math.abs(gap) > Math.abs(best.gap))) {
        best = { cohort, path, gap }
      }
    }
  }
  if (!best) {
    return undefined
  }
  const at = (p?: CheckPoint) => p?.cohorts[best.cohort]?.[pathKey(best.path)]

  return {
    cohort: best.cohort,
    path: best.path,
    before: at(before),
    after: at(after),
    expected: (after ?? before).cohorts[best.cohort]?.expected_cents,
  }
}
