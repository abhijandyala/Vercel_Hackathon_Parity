/**
 * More read-only views for the dashboard screens (Phase 8), on top of ./selectors.
 *
 * Same rules: render, never recompute. Nothing here decides a verdict. The only
 * arithmetic is counting and the difference between two observed quotes.
 */
import { attempts, decisions, issue } from '@/lib/case/selectors'
import type { CaseState } from '@/lib/case/reducer'
import type { QuoteLine, RetestChecked, RunChecked } from '@/lib/contract/schemas'

import { checkTimeline, cohorts, quoteGap, type CheckPoint } from './selectors'

/** The raw check message behind a timeline point, for its full quote lines. */
export function checkEvent(
  state: CaseState,
  event_id: string,
): RunChecked | RetestChecked | undefined {
  const found = state.events.find((e) => e.event_id === event_id)

  return found && (found.kind === 'run.checked' || found.kind === 'retest.checked')
    ? found
    : undefined
}

/** One check's quote lines for one cohort: what it should be, and what each path was quoted. */
export type CohortQuotes = {
  expected?: QuoteLine
  website?: QuoteLine
  agent?: QuoteLine
}

export function cohortQuotes(
  check: RunChecked | RetestChecked | undefined,
  cohort: string,
): CohortQuotes {
  if (!check) {
    return {}
  }
  const seen = check.data.observed[cohort]

  return {
    expected: check.data.expected[cohort],
    website: seen?.browser,
    agent: seen?.agent_tool,
  }
}

export type QuoteField = 'base_cents' | 'discount_cents' | 'line_cents' | 'shipping_cents'

export type QuoteRow =
  | {
      key: QuoteField
      label: string
      kind: 'money'
      expected?: number
      website?: number
      agent?: number
      /** Website and agent were both observed and were quoted different values. */
      differs: boolean
    }
  | {
      key: 'next_action'
      label: string
      kind: 'text'
      expected?: string
      website?: string
      agent?: string
      differs: boolean
    }

const MONEY_ROWS: { key: QuoteField; label: string }[] = [
  { key: 'base_cents', label: 'Base price' },
  { key: 'discount_cents', label: 'Discount' },
  { key: 'line_cents', label: 'Line total' },
  { key: 'shipping_cents', label: 'Shipping' },
]

/** Website and agent side by side, one aligned row per quote field. */
export function quoteRows(q: CohortQuotes): QuoteRow[] {
  const both = q.website !== undefined && q.agent !== undefined
  const rows: QuoteRow[] = MONEY_ROWS.map(({ key, label }) => ({
    key,
    label,
    kind: 'money',
    expected: q.expected?.[key],
    website: q.website?.[key],
    agent: q.agent?.[key],
    differs: both && q.website![key] !== q.agent![key],
  }))
  rows.push({
    key: 'next_action',
    label: 'Next action',
    kind: 'text',
    expected: q.expected?.next_action,
    website: q.website?.next_action,
    agent: q.agent?.next_action,
    differs: both && q.website!.next_action !== q.agent!.next_action,
  })

  return rows
}

export type CurrentGap =
  | { kind: 'gap'; cents: number; cohort: string; path: 'browser' | 'agent'; revision: string }
  | { kind: 'none'; revision: string }
  | { kind: 'unknown' }

/**
 * The largest quote gap on the newest current check, across cohorts and paths.
 * `none` when every comparable quote matched; `unknown` when nothing is comparable.
 */
export function currentGap(state: CaseState): CurrentGap {
  const latest = checkTimeline(state)
    .filter((p) => !p.isHistorical)
    .at(-1)
  if (!latest) {
    return { kind: 'unknown' }
  }
  let best: CurrentGap = { kind: 'unknown' }
  for (const cohort of cohorts(state)) {
    for (const path of ['agent', 'browser'] as const) {
      const gap = quoteGap(latest, cohort, path)
      if (gap === undefined) {
        continue
      }
      if (gap === 0) {
        if (best.kind === 'unknown') {
          best = { kind: 'none', revision: latest.revision }
        }
        continue
      }
      if (best.kind !== 'gap' || Math.abs(gap) > Math.abs(best.cents)) {
        best = { kind: 'gap', cents: gap, cohort, path, revision: latest.revision }
      }
    }
  }

  return best
}

/** Board tasks without a standing "approve for release review" on one of their attempts. */
export function openIssues(state: CaseState): number {
  const threads = new Set(
    state.events.filter((e) => e.kind === 'issue.opened').map((e) => e.data.thread_ref),
  )
  const standing = decisions(state).standing
  if (standing && standing.data.decision === 'approve_for_release_review') {
    const approved = attempts(state).find((a) => a.attempt === standing.data.attempt)
    if (approved) {
      threads.delete(approved.claim.data.thread_ref)
    }
  }

  return threads.size
}

/** The baseline check and the newest retest, for a before / after comparison. */
export function beforeAfter(state: CaseState): { before?: CheckPoint; after?: CheckPoint } {
  const points = checkTimeline(state)
  const current = points.filter((p) => !p.isHistorical)
  const pool = current.length > 0 ? current : points

  return {
    before: pool.filter((p) => p.kind === 'baseline').at(-1),
    after: pool.filter((p) => p.kind === 'retest').at(-1),
  }
}

/** Whether a case has any accepted messages that open a Board task: used by the fixes screen. */
export function hasIssue(state: CaseState): boolean {
  return issue(state) !== undefined
}

const UTC = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
})

/** A message's `at`, the same on server and client: "Dec 13, 20:01 UTC". */
export function formatAt(iso: string): string {
  return `${UTC.format(new Date(iso))} UTC`
}

/** "out_of_scope" → "out of scope". */
export function words(code: string): string {
  return code.replaceAll('_', ' ')
}
