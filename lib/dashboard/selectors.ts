/**
 * Read-only views for the dashboard, built on the case selectors (lib/case).
 *
 * Generic by design: everything comes from Person 2's checks and Person 3's
 * attempts as sent. Nothing here re-judges a verdict. The only arithmetic is
 * counting and the difference between two observed quotes, which the PRD allows
 * once the verifier reports a comparable result (page 7).
 */
import { attempts, currentRequest, decisions, issue } from '@/lib/case/selectors'
import type { CaseState } from '@/lib/case/reducer'
import type {
  CheckStatus,
  Kind,
  ParityEvent,
  QuoteLine,
  RetestChecked,
  RunChecked,
} from '@/lib/contract/schemas'

/** One cohort in one check: what it should have cost, and what each path was quoted. */
export type CohortPoint = {
  expected_cents?: number
  browser_cents?: number
  agent_cents?: number
}

/** One check over time: the baseline run or a retest of a preview. */
export type CheckPoint = {
  event_id: string
  run_id: string
  at: string
  kind: 'baseline' | 'retest'
  /** B1 for a baseline, the preview revision (P0, P1, ...) for a retest. */
  revision: string
  status: CheckStatus
  control_status: CheckStatus
  reason: string
  /** Checked under rules other than the current request's. */
  isHistorical: boolean
  cohorts: Record<string, CohortPoint>
}

const line = (q?: QuoteLine) => q?.line_cents

function toPoint(check: RunChecked | RetestChecked, snapshot?: string): CheckPoint {
  const cohorts: Record<string, CohortPoint> = {}
  const names = new Set([...Object.keys(check.data.expected), ...Object.keys(check.data.observed)])
  for (const name of names) {
    const seen = check.data.observed[name]
    cohorts[name] = {
      expected_cents: line(check.data.expected[name]),
      browser_cents: line(seen?.browser),
      agent_cents: line(seen?.agent_tool),
    }
  }

  return {
    event_id: check.event_id,
    run_id: check.run_id,
    at: check.at,
    kind: check.kind === 'run.checked' ? 'baseline' : 'retest',
    revision:
      check.kind === 'retest.checked' ? check.data.preview_revision : check.data.target_revision,
    status: check.data.status,
    control_status: check.data.control_status,
    reason: check.data.reason,
    isHistorical: snapshot !== undefined && check.data.snapshot !== snapshot,
    cohorts,
  }
}

/** Every check, oldest first by its own time: the line graph's x-axis. */
export function checkTimeline(state: CaseState): CheckPoint[] {
  const snapshot = currentRequest(state)?.data.snapshot

  return state.events
    .filter(
      (e): e is RunChecked | RetestChecked =>
        e.kind === 'run.checked' || e.kind === 'retest.checked',
    )
    .map((c) => toPoint(c, snapshot))
    .sort((a, b) => (a.at === b.at ? a.event_id.localeCompare(b.event_id) : a.at < b.at ? -1 : 1))
}

/** Cohort names in the order the merchant asked for them, then any others the checks report. */
export function cohorts(state: CaseState): string[] {
  const asked = currentRequest(state)?.data.cohort ?? []
  const reported = checkTimeline(state).flatMap((p) => Object.keys(p.cohorts))

  return [...new Set([...asked, ...reported])]
}

export type Coverage = {
  planned: number
  passed: number
  failed: number
  blocked: number
  review: number
  /** Planned checks that have not completed. */
  notRun: number
  discovery: string
}

/** Counts from the newest current check, as Person 2 reported them. The denominator is `planned`. */
export function coverage(state: CaseState): Coverage | undefined {
  const latest = checkTimeline(state)
    .filter((p) => !p.isHistorical)
    .at(-1)
  if (!latest) {
    return undefined
  }
  const event = state.events.find((e) => e.event_id === latest.event_id) as
    RunChecked | RetestChecked
  const c = event.data.coverage

  return {
    planned: c.planned,
    passed: c.passed,
    blocked: c.blocked,
    review: c.review,
    failed: Math.max(0, c.completed - c.passed - c.blocked - c.review),
    notRun: Math.max(0, c.planned - c.completed),
    discovery: c.discovery,
  }
}

/**
 * How far one path's quote sits from what the cohort should pay, in cents.
 * Only for a comparable result: a blocked or review check has no gap to show.
 */
export function quoteGap(
  point: CheckPoint,
  cohort: string,
  path: 'browser' | 'agent',
): number | undefined {
  if (point.status === 'blocked' || point.status === 'review') {
    return undefined
  }
  const c = point.cohorts[cohort]
  const seen = path === 'browser' ? c?.browser_cents : c?.agent_cents
  if (c?.expected_cents === undefined || seen === undefined) {
    return undefined
  }

  return seen - c.expected_cents
}

export type Headline = {
  tone: 'empty' | 'attention' | 'repairing' | 'verified' | 'decided' | 'blocked'
  lead: string
  rest: string
}

/** The one-glance sentence at the top of the overview. */
export function headline(state: CaseState): Headline {
  const request = currentRequest(state)
  const points = checkTimeline(state).filter((p) => !p.isHistorical)
  const first = points[0]
  const last = points.at(-1)
  if (!request || !last) {
    return {
      tone: 'empty',
      lead: 'No checks yet.',
      rest: 'Connect a store or run the sample to see how each customer is priced.',
    }
  }
  if (last.status === 'blocked') {
    return {
      tone: 'blocked',
      lead: 'The latest check was blocked.',
      rest: `${last.reason.replaceAll('_', ' ')}. Earlier evidence is kept; retry when access is back.`,
    }
  }
  const standing = decisions(state).standing
  if (standing) {
    const r = standing.data.preview_revision
    return standing.data.decision === 'approve_for_release_review'
      ? {
          tone: 'decided',
          lead: `Fix ${r} is approved for release review.`,
          rest: 'Your live store is unchanged until a person releases it.',
        }
      : {
          tone: 'attention',
          lead: `You ${standing.data.decision === 'reject' ? 'rejected' : 'asked for changes to'} fix ${r}.`,
          rest: 'The offer still needs a fix that passes an independent retest.',
        }
  }
  const verified = attempts(state).find((a) => a.stage === 'verified')
  if (verified && last.kind === 'retest' && last.status === 'pass') {
    return {
      tone: 'verified',
      lead: `Fix ${last.revision} passed an independent retest.`,
      rest: 'Both customers now get the right price. It is waiting for your decision.',
    }
  }
  const failing = first && first.status === 'fail' ? first : last
  const cohort = Object.keys(failing.cohorts).find((c) => {
    const gap = quoteGap(failing, c, 'agent')
    return gap !== undefined && gap !== 0
  })
  const gap = cohort ? quoteGap(failing, cohort, 'agent') : undefined
  const words =
    gap !== undefined
      ? `The AI agent quote is ${dollars(Math.abs(gap))} ${gap > 0 ? 'higher' : 'lower'} than it should be for ${cohort} customers.`
      : `${failing.reason.replaceAll('_', ' ')}.`

  return issue(state) && attempts(state).length > 0
    ? { tone: 'repairing', lead: '1 offer is being repaired.', rest: words }
    : { tone: 'attention', lead: '1 offer needs attention.', rest: words }
}

function dollars(cents: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100)
}

export type ActivityItem = {
  event_id: string
  at: string
  kind: Kind
  owner: 1 | 2 | 3
  /** Plain words for the merchant. */
  text: string
}

const OWNER_NAME = { 1: 'You', 2: 'Verifier', 3: 'Repair' } as const
export { OWNER_NAME }

function describe(e: ParityEvent): string {
  switch (e.kind) {
    case 'run.requested':
      return `Check requested on ${e.data.target_revision} for ${e.data.cohort.join(' and ')} customers`
    case 'run.checked':
      return `${e.data.target_revision} checked: ${e.data.status}`
    case 'issue.opened':
      return `Board task opened for ${e.data.failed_check.replaceAll('_', ' ')}`
    case 'repair.claimed':
      return `Attempt ${e.data.attempt} claimed by ${e.data.operator}`
    case 'preview.ready':
      return `Preview ${e.data.preview_revision} ready`
    case 'retest.checked':
      return `${e.data.preview_revision} retested: ${e.data.status}, control ${e.data.control_status}`
    case 'decision.recorded':
      return `${e.data.preview_revision}: ${e.data.decision.replaceAll('_', ' ')}`
    case 'review.requested':
      return 'Fix ready for your decision'
    case 'decision.validated':
      return e.data.outcome === 'accepted' ? 'Decision confirmed' : 'Decision not accepted'
    default:
      return e.kind.replaceAll('.', ' ')
  }
}

/** Every accepted message, newest first, in plain words. */
export function activity(state: CaseState): ActivityItem[] {
  return [...state.events]
    .sort((a, b) => (a.at === b.at ? b.event_id.localeCompare(a.event_id) : a.at < b.at ? 1 : -1))
    .map((e) => ({
      event_id: e.event_id,
      at: e.at,
      kind: e.kind,
      owner: e.owner,
      text: describe(e),
    }))
}

/** The revision the merchant is looking at now: the newest preview, else the baseline. */
export function currentRevision(state: CaseState): string | undefined {
  return checkTimeline(state).at(-1)?.revision ?? currentRequest(state)?.data.target_revision
}

/** Fixes that passed an independent retest, counted once per preview. */
export function verifiedRepairs(state: CaseState): number {
  return attempts(state).filter((a) => a.stage === 'verified' && !a.isHistorical).length
}
