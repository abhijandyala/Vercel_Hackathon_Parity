/**
 * Case state for one Parity case (e.g. LUMA-01). Plain JSON (no Maps/Dates) so it can
 * be stored, sent to the UI, or carried through a Workflow step unchanged.
 */
import type { CheckStatus, Decision, ParityEvent } from './contract'

export type AttemptStatus =
  | 'requested' // start_attempt effect issued, no repair.claimed yet
  | 'claimed' // repair.claimed applied
  | 'preview_ready' // preview.ready applied
  | 'rejected' // repair.rejected (scope gate or review of the artifact)
  | 'released' // repair.released

export type Verdict = {
  event_id: string
  run_id: string
  at: string
  status: CheckStatus
  control_status: CheckStatus
  reason: string
  /** Evidence-complete rule (evidence.ts). */
  complete: boolean
  missing: string[]
}

export type PreviewInfo = {
  event_id: string
  at: string
  preview_revision: string
  isolated_target: string
  artifact_ref: string
  rollback_ref: string
  origin?: string
  deployment_id?: string
  expires_at?: string
  pr_url?: string
  retired?: { at: string; reason: string }
}

export type AttemptState = {
  attempt: string // A1, A2, ...
  index: number
  /** Expected preview revision: P<index-1>. */
  preview_revision: string
  status: AttemptStatus
  reason: string // initial | control_failed | main_failed | scope_rejected | no_pr | deployment_failed | deployment_timeout | preflight_failed | no_patch | preview_expired | source_changed | claimed
  parent_attempt?: string
  source_revision: string
  claim?: { event_id: string; at: string; operator: string }
  preview?: PreviewInfo
  verdict?: Verdict
  rejected?: { event_id: string; reason_code: string }
}

export type DecisionRecord = {
  event_id: string
  at: string
  attempt: string
  preview_revision: string
  decision: Decision
  outcome: 'accepted' | 'rejected'
  reason_code?: string
}

export type CaseState = {
  case_id: string
  /** event_id → canonical payload, for dedupe (same id + same payload = duplicate). */
  seen: Record<string, string>
  /** Applied events in applied order, including events this reducer emitted. */
  log: ParityEvent[]
  /** Events waiting for a parent, released when it arrives. */
  quarantine: ParityEvent[]
  /** event_ids recorded but marked historical (non-current attempt or stale verdict). */
  historical: string[]
  issue?: {
    event_id: string
    run_id: string
    at: string
    thread_ref: string
    fingerprint: string
    source_revision: string
    failed_check: string
    evidence_refs: string[]
    expected_rule: string
    allowed_scope: string
  }
  attempts: AttemptState[]
  current_attempt?: string
  review?: { event_id: string; attempt: string; preview_revision: string; retest_run_id: string }
  decisions: DecisionRecord[]
  /** The accepted decision, if any. */
  decision?: DecisionRecord
  /**
   * Verdicts already issued (stored decision.validated events), keyed by the decision's
   * event_id. A decision is judged once, at ingest with the wall clock; a rebuild from the
   * log honors the stored verdict instead of re-judging expiry by the event's `at`.
   */
  decision_verdicts?: Record<string, { outcome: 'accepted' | 'rejected'; reason_code?: string }>
  escalated?: { event_id: string; reason_code: string }
}

export function initialState(caseId: string): CaseState {
  return {
    case_id: caseId,
    seen: {},
    log: [],
    quarantine: [],
    historical: [],
    attempts: [],
    decisions: [],
    decision_verdicts: {},
  }
}

export function findAttempt(state: CaseState, attempt: string): AttemptState | undefined {
  return state.attempts.find((a) => a.attempt === attempt)
}

export function currentAttempt(state: CaseState): AttemptState | undefined {
  return state.current_attempt ? findAttempt(state, state.current_attempt) : undefined
}

export type CaseStatus =
  | 'open'
  | 'escalated'
  | 'decided'
  | 'claiming'
  | 'repairing'
  | 'awaiting_retest'
  | 'retest_failed'
  | 'blocked'
  | 'awaiting_decision'
  | 'closed'

/** Derived, order-independent status of the case. */
export function caseStatus(state: CaseState): CaseStatus {
  if (!state.issue) return 'open'
  if (state.escalated) return 'escalated'
  if (state.decision) return 'decided'
  const cur = currentAttempt(state)
  if (!cur) return 'open'
  if (state.review && state.review.attempt === cur.attempt) return 'awaiting_decision'
  if (cur.status === 'requested') return 'claiming'
  if (cur.status === 'released') return 'closed'
  if (cur.status === 'claimed' || cur.status === 'rejected') return 'repairing'
  if (cur.preview?.retired) return 'blocked'
  if (!cur.verdict) return 'awaiting_retest'
  if (cur.verdict.status === 'fail') return 'retest_failed'
  return 'blocked'
}
