/**
 * Read-only views of a case. Every screen reads these, never the raw list.
 *
 * Rules (PRD pages 5 and 9):
 * - Verdicts are Person 2's words, read as sent; nothing here re-judges a price.
 * - Results are ordered by their own `at`, never by arrival, so an older success
 *   can never replace a newer failure, and arrival order cannot change the view.
 * - A result under an older policy snapshot or target revision is historical.
 * - Approval is gating only: enabled for the newest preview with a passing
 *   retest under the current rules and complete evidence.
 */
import type {
  CheckStatus,
  DecisionRecorded,
  EventOf,
  IssueOpened,
  Kind,
  ParityEvent,
  PreviewReady,
  RepairClaimed,
  RetestChecked,
  RunChecked,
  RunRequested,
} from '@/lib/contract/schemas'

import type { CaseState } from './reducer'

/** Worse statuses win a tie on `at`, so a success never hides a failure. */
const SEVERITY: Record<CheckStatus, number> = { pass: 0, review: 1, blocked: 2, fail: 3 }

function ofKind<K extends Kind>(state: CaseState, kind: K): EventOf<K>[] {
  return state.events.filter((e): e is EventOf<K> => e.kind === kind)
}

/** Oldest first by `at`, then by event_id, so the order never depends on arrival. */
function chronological<E extends ParityEvent>(events: E[]): E[] {
  return [...events].sort((a, b) =>
    a.at === b.at ? a.event_id.localeCompare(b.event_id) : a.at < b.at ? -1 : 1,
  )
}

function latest<E extends ParityEvent>(events: E[]): E | undefined {
  return chronological(events).at(-1)
}

/** The newest check; on a tie of `at`, the worse status. */
function latestCheck<E extends RunChecked | RetestChecked>(checks: E[]): E | undefined {
  return [...checks]
    .sort((a, b) => {
      if (a.at !== b.at) {
        return a.at < b.at ? -1 : 1
      }
      const bySeverity = SEVERITY[a.data.status] - SEVERITY[b.data.status]

      return bySeverity !== 0 ? bySeverity : a.event_id.localeCompare(b.event_id)
    })
    .at(-1)
}

export function currentRequest(state: CaseState): RunRequested | undefined {
  return latest(ofKind(state, 'run.requested'))
}

export type BaselineView = {
  request: RunRequested
  check?: RunChecked
  isHistorical: boolean
}

/** The latest baseline check for the current request; or the last one, marked historical. */
export function baseline(state: CaseState): BaselineView | undefined {
  const request = currentRequest(state)
  if (!request) {
    return undefined
  }
  const checks = ofKind(state, 'run.checked')
  const current = latestCheck(checks.filter((c) => c.run_id === request.run_id))
  if (current) {
    return { request, check: current, isHistorical: false }
  }
  const previous = latestCheck(checks)

  return { request, check: previous, isHistorical: previous !== undefined }
}

export function issue(state: CaseState): IssueOpened | undefined {
  return latest(ofKind(state, 'issue.opened'))
}

export type AttemptStage =
  'claimed' | 'preview_ready' | 'retest_failed' | 'retest_blocked' | 'retest_review' | 'verified'

export type AttemptView = {
  attempt: string
  claim: RepairClaimed
  preview?: PreviewReady
  retest?: RetestChecked
  stage: AttemptStage
  /** True when its retest ran under an older policy or target than the current request. */
  isHistorical: boolean
}

function stageOf(preview?: PreviewReady, retest?: RetestChecked): AttemptStage {
  if (!preview) {
    return 'claimed'
  }
  if (!retest) {
    return 'preview_ready'
  }
  const { status, control_status } = retest.data
  if (status === 'fail' || control_status === 'fail') {
    return 'retest_failed'
  }
  if (status === 'blocked' || control_status === 'blocked') {
    return 'retest_blocked'
  }
  if (status === 'review' || control_status === 'review') {
    return 'retest_review'
  }

  return 'verified'
}

/** Every repair attempt, oldest first, with its preview and latest retest. */
export function attempts(state: CaseState): AttemptView[] {
  const request = currentRequest(state)
  const previews = ofKind(state, 'preview.ready')
  const retests = ofKind(state, 'retest.checked')

  return chronological(ofKind(state, 'repair.claimed')).map((claim) => {
    const preview = latest(previews.filter((p) => p.data.attempt === claim.data.attempt))
    const retest = preview
      ? latestCheck(
          retests.filter((r) => r.data.preview_revision === preview.data.preview_revision),
        )
      : undefined
    const isHistorical =
      retest !== undefined &&
      request !== undefined &&
      retest.data.snapshot !== request.data.snapshot

    return {
      attempt: claim.data.attempt,
      claim,
      preview,
      retest,
      stage: stageOf(preview, retest),
      isHistorical,
    }
  })
}

/** The attempt the merchant is looking at: the one with the newest activity. */
export function currentAttempt(state: CaseState): AttemptView | undefined {
  const all = attempts(state)
  const activity = (a: AttemptView) =>
    a.preview && a.preview.at > a.claim.at ? a.preview.at : a.claim.at

  return [...all]
    .sort((a, b) => (activity(a) < activity(b) ? -1 : activity(a) > activity(b) ? 1 : 0))
    .at(-1)
}

export function currentPreview(state: CaseState): PreviewReady | undefined {
  return currentAttempt(state)?.preview
}

/** Every cohort has both paths observed and evidence to open. A presence check, not a verdict. */
function hasCompleteEvidence(retest: RetestChecked): boolean {
  const cohorts = Object.values(retest.data.observed)

  return (
    cohorts.length > 0 &&
    cohorts.every(
      (c) => c.browser !== undefined && c.agent_tool !== undefined && c.evidence_refs.length > 0,
    )
  )
}

type GateCode =
  | 'no_request'
  | 'no_attempt'
  | 'no_preview'
  | 'not_newest'
  | 'no_retest'
  | 'older_rules'
  | 'failed'
  | 'blocked'
  | 'review'
  | 'incomplete'

type Gate =
  | { ok: true; attempt: string; preview_revision: string }
  | { ok: false; code: GateCode; reason: string }

/** Whether a decision on this preview would be allowed, ignoring decisions already made. */
function gateFor(state: CaseState, preview_revision: string | undefined): Gate {
  const request = currentRequest(state)
  if (!request) {
    return { ok: false, code: 'no_request', reason: 'No run has been requested yet.' }
  }
  const current = currentAttempt(state)
  if (!current) {
    return { ok: false, code: 'no_attempt', reason: 'No proposed change to review yet.' }
  }
  if (!current.preview) {
    return {
      ok: false,
      code: 'no_preview',
      reason: `Waiting for a preview of attempt ${current.attempt}.`,
    }
  }
  const p = current.preview.data.preview_revision
  if (preview_revision !== undefined && preview_revision !== p) {
    return {
      ok: false,
      code: 'not_newest',
      reason: `${preview_revision} is not the newest preview; ${p} needs verification.`,
    }
  }
  const retest = current.retest
  if (!retest) {
    return { ok: false, code: 'no_retest', reason: `Approval needs a retest of ${p}.` }
  }
  if (retest.data.snapshot !== request.data.snapshot) {
    return {
      ok: false,
      code: 'older_rules',
      reason: `The retest of ${p} used older rules (${retest.data.snapshot}). Run it with the current rules (${request.data.snapshot}).`,
    }
  }
  switch (current.stage) {
    case 'retest_failed':
      return { ok: false, code: 'failed', reason: `The retest of ${p} failed.` }
    case 'retest_blocked':
      return { ok: false, code: 'blocked', reason: `The retest of ${p} was blocked.` }
    case 'retest_review':
      return { ok: false, code: 'review', reason: `The retest of ${p} needs your review first.` }
    default:
      break
  }
  if (!hasCompleteEvidence(retest)) {
    return { ok: false, code: 'incomplete', reason: `Evidence for ${p} is incomplete.` }
  }

  return { ok: true, attempt: current.attempt, preview_revision: p }
}

export type DecisionsView = {
  /** The decision that stands for the current preview, if any. */
  standing?: DecisionRecorded
  /** Decisions that were refused, with the reason. */
  refused: { event: DecisionRecorded; reason: string }[]
  /** Decisions that stood under earlier rules and are now kept as history. */
  historical: DecisionRecorded[]
}

export function decisions(state: CaseState): DecisionsView {
  const refused: DecisionsView['refused'] = []
  const historical: DecisionRecorded[] = []
  let standing: DecisionRecorded | undefined

  for (const d of chronological(ofKind(state, 'decision.recorded'))) {
    const gate = gateFor(state, d.data.preview_revision)
    if (gate.ok && d.data.attempt === gate.attempt) {
      standing = d
    } else if (!gate.ok && gate.code === 'older_rules') {
      historical.push(d)
    } else {
      refused.push({
        event: d,
        reason: gate.ok ? 'Attempt does not match the preview.' : gate.reason,
      })
    }
  }

  return { standing, refused, historical }
}

export type Approval =
  | { canApprove: true; attempt: string; preview_revision: string }
  | { canApprove: false; reason: string }

/** Whether "Approve for release review" is enabled now, and if not, why (shown as text). */
export function approval(state: CaseState): Approval {
  const gate = gateFor(state, undefined)
  if (!gate.ok) {
    return { canApprove: false, reason: gate.reason }
  }
  if (decisions(state).standing) {
    return {
      canApprove: false,
      reason: `A decision is already recorded for ${gate.preview_revision}.`,
    }
  }

  return { canApprove: true, attempt: gate.attempt, preview_revision: gate.preview_revision }
}

export type Responsibility = {
  thread_ref: string
  claimant?: string
  latest: { kind: Kind; at: string }
}

/** Who holds the Board task and what happened last on it (PRD page 8). */
export function responsibility(state: CaseState): Responsibility | undefined {
  const opened = issue(state)
  if (!opened) {
    return undefined
  }
  const thread = opened.data.thread_ref
  const onThread = state.events.filter(
    (e) => 'thread_ref' in e.data && (e.data as { thread_ref?: string }).thread_ref === thread,
  )
  const last = latest(onThread) ?? opened
  const claim = latest(ofKind(state, 'repair.claimed').filter((c) => c.data.thread_ref === thread))

  return {
    thread_ref: thread,
    claimant: claim?.data.operator,
    latest: { kind: last.kind, at: last.at },
  }
}

/** Every accepted message of one run, oldest first: recovering a run by its id after a timeout. */
export function runById(state: CaseState, run_id: string): ParityEvent[] {
  return chronological(state.events.filter((e) => e.run_id === run_id))
}
