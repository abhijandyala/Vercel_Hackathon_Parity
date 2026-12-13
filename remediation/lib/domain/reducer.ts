/**
 * Pure case reducer (PRD page 5, 7, 9, 10). `reduce` never mutates its input and never
 * reads the clock: time comes from event `at` (or `opts.now` for decision expiry).
 *
 * Rules implemented:
 * - Dedupe by event_id: same id + same payload → `duplicate`; same id + different
 *   payload → `rejected` (`event_id_conflict`).
 * - Quarantine an event until its parent exists (claim before issue, preview before
 *   claim, retest before preview, decision before preview/retest); release on arrival.
 * - One active claim per (case, fingerprint, source_revision): a redelivered
 *   issue.opened (new event_id, same fingerprint+source) returns the existing attempt.
 * - Attempts A1, A2, ... with preview revisions P0, P1, ... (A<n> → P<n-1>).
 * - Retest fail on the current attempt → `start_attempt` (control_failed / main_failed).
 *   Pass + complete evidence → emit `review.requested`. Pass but incomplete → no review.
 * - Retest for a non-current attempt, or older than the current verdict → historical.
 *   A newer failure beats an older success.
 * - Decisions validated by decision.ts; result emitted as `decision.validated`.
 *
 * Emitted Person 3 events use deterministic ids (ids.ts), the issue's run_id and the
 * triggering event's `at`, so replaying the same inputs yields identical outputs.
 */
import { EMIT_VERSION, KIND_OWNER, type EventOf, type Kind, type ParityEvent } from './contract'
import { validateDecision } from './decision'
import { missingEvidence } from './evidence'
import { attemptId, attemptIndex, p3EventId, previewRevisionFor } from './ids'
import { findAttempt, type AttemptState, type CaseState, type DecisionRecord, type Verdict } from './state'

export type Effect =
  | { type: 'claim_task'; threadRef: string }
  | { type: 'start_attempt'; attempt: string; reason: string; parentAttempt?: string }
  | { type: 'emit'; event: ParityEvent }
  | { type: 'board_post'; threadRef: string; event: ParityEvent }
  | { type: 'retire_preview'; previewRevision: string; reason: string }

export type ReduceOutcome = 'applied' | 'duplicate' | 'quarantined' | 'rejected'

export type ReduceResult = {
  state: CaseState
  effects: Effect[]
  outcome: ReduceOutcome
  reason?: string
}

/** Hard cap on attempts per case (P0 seeded + up to 2 Factory attempts). Beyond it: escalate. */
export const MAX_ATTEMPTS = 3

export type ReduceOptions = {
  /** Clock used for decision expiry checks. Defaults to the decision event's `at`. */
  now?: string
}

type StepResult = {
  outcome: 'applied' | 'duplicate' | 'rejected'
  reason?: string
  /** Whether to remember the event_id (rejections of malformed sequencing are not remembered). */
  record: boolean
  effects: Effect[]
}

// ---------- helpers ----------

/** Stable JSON with sorted object keys, used to compare payloads for dedupe. */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>
    return `{${Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(obj[k])}`)
      .join(',')}}`
  }
  return JSON.stringify(value)
}

const ms = (iso: string) => Date.parse(iso)

function setCurrent(s: CaseState) {
  const top = s.attempts.reduce<AttemptState | undefined>((best, a) => (!best || a.index > best.index ? a : best), undefined)
  s.current_attempt = top?.attempt
  s.attempts.sort((a, b) => a.index - b.index)
}

function markHistorical(s: CaseState, eventId: string) {
  if (!s.historical.includes(eventId)) s.historical.push(eventId)
}

function emit<K extends Kind>(
  s: CaseState,
  kind: K,
  attempt: string,
  data: EventOf<K>['data'],
  at: string,
  discriminator?: string,
): Effect[] {
  const event = {
    version: EMIT_VERSION,
    event_id: p3EventId(s.case_id, attempt, kind, discriminator),
    case_id: s.case_id,
    run_id: s.issue?.run_id ?? 'R1',
    kind,
    owner: KIND_OWNER[kind],
    at,
    data,
  } as ParityEvent
  s.seen[event.event_id] = canonical(event)
  s.log.push(event)
  const threadRef = s.issue?.thread_ref
  const effects: Effect[] = [{ type: 'emit', event }]
  if (threadRef) effects.push({ type: 'board_post', threadRef, event })
  return effects
}

/** Start the next attempt after `from`, or escalate when the cap is reached. */
function nextAttempt(s: CaseState, from: AttemptState, reason: string, at: string): Effect[] {
  const maxIndex = Math.max(0, ...s.attempts.map((a) => a.index))
  if (maxIndex >= MAX_ATTEMPTS) {
    if (s.escalated) return []
    const effects = emit(
      s,
      'repair.escalated',
      from.attempt,
      { thread_ref: s.issue!.thread_ref, attempt: from.attempt, reason_code: 'max_attempts', answer_owner: 'merchant', question: `Attempt cap (${MAX_ATTEMPTS}) reached after ${reason}; a person must decide the next step.` },
      at,
    )
    s.escalated = { event_id: p3EventId(s.case_id, from.attempt, 'repair.escalated'), reason_code: 'max_attempts' }
    return effects
  }
  const attempt = attemptId(maxIndex + 1)
  s.attempts.push({
    attempt,
    index: maxIndex + 1,
    preview_revision: previewRevisionFor(attempt),
    status: 'requested',
    reason,
    parent_attempt: from.attempt,
    source_revision: s.issue!.source_revision,
  })
  setCurrent(s)
  return [{ type: 'start_attempt', attempt, reason, parentAttempt: from.attempt }]
}

function buildVerdict(e: EventOf<'retest.checked'>): Verdict {
  const missing = missingEvidence(e.data)
  return {
    event_id: e.event_id,
    run_id: e.run_id,
    at: e.at,
    status: e.data.status,
    control_status: e.data.control_status,
    reason: e.data.reason,
    complete: missing.length === 0,
    missing,
  }
}

const isFail = (v: Verdict) => v.status === 'fail' || v.control_status === 'fail'
const isVerifiedPass = (v: Verdict) => v.status === 'pass' && v.control_status === 'pass' && v.complete

/** Whether `incoming` should replace `existing` (newer wins; on a tie, a failure wins). */
function supersedes(incoming: Verdict, existing: Verdict | undefined): boolean {
  if (!existing) return true
  const d = ms(incoming.at) - ms(existing.at)
  if (d !== 0) return d > 0
  return isFail(incoming) && !isFail(existing)
}

// ---------- parents (quarantine) ----------

/** Returns a description of the missing parent, or null when the event can be applied. */
function missingParent(s: CaseState, e: ParityEvent): string | null {
  switch (e.kind) {
    case 'run.requested':
    case 'run.checked':
    case 'issue.opened':
    case 'connection.updated':
      return null
    case 'repair.claimed':
    case 'repair.escalated':
      return s.issue ? null : 'issue.opened'
    case 'repair.rejected':
    case 'repair.released':
    case 'decision.validated':
      if (!s.issue) return 'issue.opened'
      return findAttempt(s, e.data.attempt) ? null : `attempt ${e.data.attempt}`
    case 'preview.ready': {
      if (!s.issue) return 'issue.opened'
      const a = findAttempt(s, e.data.attempt)
      return a?.claim ? null : `repair.claimed ${e.data.attempt}`
    }
    case 'preview.retired':
    case 'retest.checked': {
      const a = findAttempt(s, e.data.attempt)
      return a?.preview ? null : `preview.ready ${e.data.attempt}`
    }
    case 'review.requested': {
      const a = findAttempt(s, e.data.attempt)
      return a?.verdict ? null : `retest.checked ${e.data.attempt}`
    }
    case 'decision.recorded': {
      const a = findAttempt(s, e.data.attempt)
      if (!a?.preview) return `preview.ready ${e.data.attempt}`
      // A decision naming a revision that this attempt never had can be judged now.
      if (a.preview.preview_revision !== e.data.preview_revision) return null
      return a.verdict ? null : `retest.checked ${e.data.attempt}/${e.data.preview_revision}`
    }
  }
}

// ---------- per-kind steps ----------

const applied = (effects: Effect[] = [], reason?: string): StepResult => ({ outcome: 'applied', record: true, effects, reason })
const rejected = (reason: string, record = false, effects: Effect[] = []): StepResult => ({ outcome: 'rejected', reason, record, effects })

function onIssueOpened(s: CaseState, e: EventOf<'issue.opened'>): StepResult {
  const lastCheck = [...s.log].reverse().find((x): x is EventOf<'run.checked'> => x.kind === 'run.checked')
  const source = e.data.source_revision ?? lastCheck?.data.target_revision ?? 'B1'

  if (!s.issue) {
    s.issue = {
      event_id: e.event_id,
      run_id: e.run_id,
      at: e.at,
      thread_ref: e.data.thread_ref,
      fingerprint: e.data.fingerprint,
      source_revision: source,
      failed_check: e.data.failed_check,
      evidence_refs: e.data.evidence_refs,
      expected_rule: e.data.expected_rule,
      allowed_scope: e.data.allowed_scope,
    }
    const attempt = attemptId(1)
    s.attempts.push({
      attempt,
      index: 1,
      preview_revision: previewRevisionFor(attempt),
      status: 'requested',
      reason: 'initial',
      source_revision: source,
    })
    setCurrent(s)
    return applied([
      { type: 'claim_task', threadRef: e.data.thread_ref },
      { type: 'start_attempt', attempt, reason: 'initial' },
    ])
  }

  if (e.data.fingerprint !== s.issue.fingerprint) return rejected('fingerprint_conflict')
  if (source === s.issue.source_revision) {
    // Same finding, same source: one active claim. Return the existing attempt.
    return { outcome: 'duplicate', reason: 'existing_attempt', record: true, effects: [] }
  }

  // PRD p10: a newer source lands while a result is pending → old result historical,
  // bind a new attempt to the new source.
  const prev = s.attempts.find((a) => a.attempt === s.current_attempt)!
  s.issue.source_revision = source
  s.review = undefined
  const effects: Effect[] = []
  if (prev.preview && !prev.preview.retired) {
    effects.push({ type: 'retire_preview', previewRevision: prev.preview.preview_revision, reason: 'source_changed' })
  }
  effects.push(...nextAttempt(s, prev, 'source_changed', e.at))
  return applied(effects, 'source_changed')
}

function onRepairClaimed(s: CaseState, e: EventOf<'repair.claimed'>): StepResult {
  if (e.data.source_revision !== s.issue!.source_revision) return rejected('source_mismatch')
  let a = findAttempt(s, e.data.attempt)
  if (a?.claim) return rejected('already_claimed')
  if (!a) {
    const index = attemptIndex(e.data.attempt)
    if (Number.isNaN(index)) return rejected('bad_attempt')
    a = {
      attempt: e.data.attempt,
      index,
      preview_revision: previewRevisionFor(e.data.attempt),
      status: 'requested',
      reason: e.data.attempt_reason ?? 'claimed',
      parent_attempt: e.data.parent_attempt,
      source_revision: e.data.source_revision,
    }
    s.attempts.push(a)
    setCurrent(s)
  }
  a.claim = { event_id: e.event_id, at: e.at, operator: e.data.operator }
  if (a.status === 'requested') a.status = 'claimed'
  if (s.current_attempt !== a.attempt) markHistorical(s, e.event_id)
  return applied()
}

function onPreviewReady(s: CaseState, e: EventOf<'preview.ready'>): StepResult {
  const a = findAttempt(s, e.data.attempt)!
  if (a.preview) return rejected('preview_already_ready')
  if (a.status === 'rejected' || a.status === 'released') return rejected(`attempt_${a.status}`)
  if (e.data.preview_revision !== a.preview_revision) return rejected('revision_mismatch')
  a.preview = {
    event_id: e.event_id,
    at: e.at,
    preview_revision: e.data.preview_revision,
    isolated_target: e.data.isolated_target,
    artifact_ref: e.data.artifact_ref,
    rollback_ref: e.data.rollback_ref,
    origin: e.data.origin,
    deployment_id: e.data.deployment_id,
    expires_at: e.data.expires_at,
    pr_url: e.data.pr_url,
  }
  a.status = 'preview_ready'
  if (s.current_attempt !== a.attempt) {
    markHistorical(s, e.event_id)
    return applied([], 'historical')
  }
  return applied()
}

function onRetestChecked(s: CaseState, e: EventOf<'retest.checked'>): StepResult {
  const a = findAttempt(s, e.data.attempt)!
  if (e.data.preview_revision !== a.preview!.preview_revision) return rejected('revision_mismatch')
  // PRD p9 step 4: the verdict must be about the exact revision. A result that tested
  // another revision (target or observed) can't count; only a `blocked` verdict, which is
  // how Person 2 reports a preview answering with the wrong revision, is kept.
  const testedOther =
    e.data.target_revision !== e.data.preview_revision ||
    (e.data.observed_revision !== undefined && e.data.observed_revision !== e.data.preview_revision)
  if (testedOther && e.data.status !== 'blocked') return rejected('tested_revision_mismatch')

  const verdict = buildVerdict(e)
  if (!supersedes(verdict, a.verdict)) {
    markHistorical(s, e.event_id)
    return applied([], 'historical')
  }
  a.verdict = verdict

  if (s.current_attempt !== a.attempt) {
    markHistorical(s, e.event_id)
    return applied([], 'historical')
  }
  if (a.preview!.retired) return applied([], 'preview_retired')

  // A newer verdict that isn't a verified pass invalidates a pending review.
  if (s.review?.attempt === a.attempt && !isVerifiedPass(verdict)) s.review = undefined

  if (isFail(verdict)) {
    if (s.decision || s.escalated) return applied([], 'case_closed')
    const reason = verdict.control_status === 'fail' ? 'control_failed' : 'main_failed'
    return applied(nextAttempt(s, a, reason, e.at), reason)
  }
  if (isVerifiedPass(verdict)) {
    if (s.review?.attempt === a.attempt) return applied([], 'review_already_requested')
    const effects = emit(
      s,
      'review.requested',
      a.attempt,
      {
        thread_ref: s.issue!.thread_ref,
        attempt: a.attempt,
        preview_revision: a.preview!.preview_revision,
        retest_run_id: e.run_id,
        retest_event_id: e.event_id,
      },
      e.at,
    )
    s.review = {
      event_id: p3EventId(s.case_id, a.attempt, 'review.requested'),
      attempt: a.attempt,
      preview_revision: a.preview!.preview_revision,
      retest_run_id: e.run_id,
    }
    return applied(effects)
  }
  // pass with incomplete evidence, blocked, or review → stays open, no approval.
  return applied([], verdict.status === 'pass' ? 'verification_incomplete' : verdict.status)
}

function onDecisionRecorded(s: CaseState, e: EventOf<'decision.recorded'>, now: string): StepResult {
  // A decision is judged once. If a verdict for it is already stored, honor it.
  const stored = s.decision_verdicts?.[e.event_id]
  const v = stored ?? validateDecision(s, e, now)
  const record: DecisionRecord = {
    event_id: e.event_id,
    at: e.at,
    attempt: e.data.attempt,
    preview_revision: e.data.preview_revision,
    decision: e.data.decision,
    outcome: v.outcome,
    reason_code: v.reason_code,
  }
  s.decisions.push(record)
  const effects = emit(
    s,
    'decision.validated',
    e.data.attempt,
    {
      thread_ref: s.issue!.thread_ref,
      attempt: e.data.attempt,
      preview_revision: e.data.preview_revision,
      decision: e.data.decision,
      outcome: v.outcome,
      reason_code: v.reason_code,
      decision_event_id: e.event_id,
      production_changed: e.data.production_changed,
    },
    e.at,
    e.event_id,
  )
  if (v.outcome === 'rejected') return rejected(v.reason_code ?? 'rejected', true, effects)

  // Accepted.
  if (e.data.decision === 'approve_for_release_review') {
    s.decision = record
    return applied(effects)
  }
  // reject / request_changes: invalidate pending approvals and retire the preview.
  s.review = undefined
  if (e.data.decision === 'reject') s.decision = record
  effects.push({ type: 'retire_preview', previewRevision: e.data.preview_revision, reason: `decision_${e.data.decision}` })
  return applied(effects, e.data.decision)
}

/**
 * Applies a stored decision.validated: its verdict is authoritative for that decision
 * (it was judged at ingest, with the wall clock). If the decision was already re-judged
 * differently during a rebuild, the record and the case's final decision are corrected.
 */
function reconcileDecision(s: CaseState, e: EventOf<'decision.validated'>): StepResult {
  const did = e.data.decision_event_id
  if (!did) return applied()
  s.decision_verdicts = { ...(s.decision_verdicts ?? {}), [did]: { outcome: e.data.outcome, reason_code: e.data.reason_code } }
  const rec = s.decisions.find((d) => d.event_id === did)
  if (!rec || (rec.outcome === e.data.outcome && rec.reason_code === e.data.reason_code)) return applied()
  rec.outcome = e.data.outcome
  rec.reason_code = e.data.reason_code
  if (rec.outcome === 'rejected') {
    if (s.decision?.event_id === did) s.decision = undefined
  } else {
    if (rec.decision !== 'approve_for_release_review') s.review = undefined
    if (rec.decision !== 'request_changes') s.decision = rec
  }
  return applied([], 'stored_verdict')
}

function onPreviewRetired(s: CaseState, e: EventOf<'preview.retired'>): StepResult {
  const a = findAttempt(s, e.data.attempt)!
  if (a.preview!.preview_revision !== e.data.preview_revision) return rejected('revision_mismatch')
  if (a.preview!.retired) return applied([], 'already_retired')
  a.preview!.retired = { at: e.at, reason: e.data.reason }
  if (s.review?.attempt === a.attempt) s.review = undefined
  // PRD p9: an expired preview loses its approval and needs a new verifiable target.
  if (e.data.reason === 'preview_expired' && s.current_attempt === a.attempt && !s.decision && !s.escalated) {
    return applied(nextAttempt(s, a, 'preview_expired', e.at), 'preview_expired')
  }
  return applied()
}

function onRepairRejected(s: CaseState, e: EventOf<'repair.rejected'>): StepResult {
  const a = findAttempt(s, e.data.attempt)!
  a.status = 'rejected'
  a.rejected = { event_id: e.event_id, reason_code: e.data.reason }
  if (s.current_attempt !== a.attempt || s.decision || s.escalated) {
    markHistorical(s, e.event_id)
    return applied([], 'historical')
  }
  const reason = attemptReasonForRejection(e.data.reason)
  return applied(nextAttempt(s, a, reason, e.at), reason)
}

/**
 * The next attempt's reason after a repair.rejected: the pipeline's own reason
 * (no_pr, deployment_failed, deployment_timeout, preflight_failed, no_patch, ...),
 * with `scope_gate` named `scope_rejected`, and `scope_rejected` when none is given.
 */
function attemptReasonForRejection(reason: string | undefined): string {
  const r = reason?.trim()
  if (!r || r === 'scope_gate') return 'scope_rejected'
  return r
}

function step(s: CaseState, e: ParityEvent, now: string | undefined): StepResult {
  switch (e.kind) {
    case 'run.requested':
    case 'run.checked':
    case 'connection.updated':
      return applied()
    case 'issue.opened':
      return onIssueOpened(s, e)
    case 'repair.claimed':
      return onRepairClaimed(s, e)
    case 'preview.ready':
      return onPreviewReady(s, e)
    case 'retest.checked':
      return onRetestChecked(s, e)
    case 'decision.recorded':
      return onDecisionRecorded(s, e, now ?? e.at)
    case 'preview.retired':
      return onPreviewRetired(s, e)
    case 'repair.rejected':
      return onRepairRejected(s, e)
    case 'repair.escalated':
      s.escalated ??= { event_id: e.event_id, reason_code: e.data.reason_code ?? 'escalated' }
      return applied()
    case 'repair.released': {
      const a = findAttempt(s, e.data.attempt)!
      a.status = 'released'
      return applied()
    }
    case 'review.requested': {
      const a = findAttempt(s, e.data.attempt)!
      if (s.current_attempt !== a.attempt || !a.verdict || !isVerifiedPass(a.verdict)) return rejected('not_verified')
      s.review = { event_id: e.event_id, attempt: a.attempt, preview_revision: e.data.preview_revision, retest_run_id: e.data.retest_run_id }
      return applied()
    }
    case 'decision.validated':
      return reconcileDecision(s, e)
  }
}

// ---------- entry point ----------

const byArrivalKey = (a: ParityEvent, b: ParityEvent) => ms(a.at) - ms(b.at) || (a.event_id < b.event_id ? -1 : a.event_id > b.event_id ? 1 : 0)

export function reduce(state: CaseState, event: ParityEvent, opts: ReduceOptions = {}): ReduceResult {
  if (event.case_id !== state.case_id) {
    return { state, effects: [], outcome: 'rejected', reason: 'case_mismatch' }
  }
  const key = canonical(event)
  const prior = state.seen[event.event_id]
  if (prior !== undefined) {
    if (prior === key) return { state, effects: [], outcome: 'duplicate', reason: 'duplicate_event_id' }
    // Our own stored decision.validated differs from the one just re-derived during a
    // rebuild (e.g. expiry judged by wall clock at ingest): the stored verdict wins.
    if (event.kind === 'decision.validated' && event.owner === 3) {
      const s: CaseState = structuredClone(state)
      const r = reconcileDecision(s, event)
      s.seen[event.event_id] = key
      s.log = s.log.map((x) => (x.event_id === event.event_id ? event : x))
      return { state: s, effects: [], outcome: 'applied', reason: r.reason ?? 'stored_verdict' }
    }
    return { state, effects: [], outcome: 'rejected', reason: 'event_id_conflict' }
  }

  const s: CaseState = structuredClone(state)

  const parent = missingParent(s, event)
  if (parent) {
    s.seen[event.event_id] = key
    s.quarantine.push(event)
    return { state: s, effects: [], outcome: 'quarantined', reason: `waiting_for:${parent}` }
  }

  const r = step(s, event, opts.now)
  if (!r.record) return { state, effects: [], outcome: 'rejected', reason: r.reason }
  s.seen[event.event_id] = key
  if (r.outcome !== 'duplicate') s.log.push(event)

  const effects = [...r.effects]
  if (r.outcome !== 'duplicate') effects.push(...releaseQuarantine(s, opts))
  return { state: s, effects, outcome: r.outcome, reason: r.reason }
}

/** Applies quarantined events whose parent now exists, until nothing more can move. */
function releaseQuarantine(s: CaseState, opts: ReduceOptions): Effect[] {
  const effects: Effect[] = []
  let progressed = true
  while (progressed && s.quarantine.length > 0) {
    progressed = false
    s.quarantine.sort(byArrivalKey)
    for (const q of s.quarantine) {
      if (missingParent(s, q)) continue
      s.quarantine = s.quarantine.filter((x) => x.event_id !== q.event_id)
      const r = step(s, q, opts.now)
      if (r.outcome !== 'duplicate' && r.record) s.log.push(q)
      // A released event that turns out invalid stays remembered (its id was accepted
      // into quarantine) but has no effect.
      effects.push(...r.effects)
      progressed = true
      break
    }
  }
  return effects
}

/** Replays a list of events from a fresh state (handy for tests, rebuilds and the UI). */
export function replay(state: CaseState, events: ParityEvent[], opts: ReduceOptions = {}) {
  let s = state
  const results: Array<Omit<ReduceResult, 'state'>> = []
  for (const e of events) {
    const r = reduce(s, e, opts)
    s = r.state
    results.push({ effects: r.effects, outcome: r.outcome, reason: r.reason })
  }
  return { state: s, results }
}
