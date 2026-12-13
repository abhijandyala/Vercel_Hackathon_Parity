/**
 * The inbox: one path for every incoming Parity event, whether it arrives signed on
 * `POST /api/events` or as a `parity-event@1` block on the Board.
 *
 * Pure over its dependencies so it can be tested without Blob, Board or Workflow:
 * verify (HTTP only) → parse → dedupe → reduce → append → act on the kind.
 */
import type { EventOf, ParityEvent, ParseResult } from '@/lib/domain/contract'
import { canonical, type Effect } from '@/lib/domain/reducer'
import type { CaseState } from '@/lib/domain/state'
import { normalizeInbound, SECRET_HEADER, verifySharedSecret } from '@/lib/integrations/person2'

export type Writer = 1 | 2

export type ReduceResult = {
  state: CaseState
  effects: Effect[]
  outcome: 'applied' | 'duplicate' | 'quarantined' | 'rejected'
  reason?: string
}

export type InboxDeps = {
  verify: (rawBody: string, header: string | null, writer: Writer) => boolean | Promise<boolean>
  parse: (raw: unknown) => ParseResult
  store: {
    has(caseId: string, eventId: string): Promise<boolean>
    append(event: ParityEvent): Promise<{ appended: boolean }>
    list(caseId: string): Promise<ParityEvent[]>
  }
  initialState: (caseId: string) => CaseState
  /** `now` is passed only for the newly arrived event (decision expiry); replays use event time. */
  reduce: (state: CaseState, event: ParityEvent, opts?: { now?: string }) => ReduceResult
  /** Wall clock for the new event's reduce. Omit in tests to judge by event time. */
  now?: () => string
  /** Starts the repair workflow once per token; a duplicate returns the owner's run. */
  startRepair: (event: EventOf<'issue.opened'>, token: string) => Promise<{ runId: string; duplicate: boolean }>
  /** Resumes a workflow hook; null when no run is waiting on that token. */
  resume: (token: string, payload: ParityEvent) => Promise<{ runId: string } | null>
  /** Appends and publishes events the reducer emitted (review.requested, decision.validated, ...). */
  applyEffects?: (effects: ReduceResult['effects'], state: CaseState) => Promise<string[]>
  /** Checks Person 2's shared `x-parity-secret` header. Defaults to `PERSON2_WEBHOOK_SECRET`. */
  verifySecret?: (given: string) => boolean
}

export type InboxOutcome =
  | 'applied'
  | 'duplicate'
  | 'quarantined'
  | 'rejected'
  | 'unauthorized'
  | 'invalid'
  | 'ignored'

export type InboxResult = {
  status: number
  body: {
    outcome: InboxOutcome
    event_id?: string
    reason?: string
    detail?: string
    run_id?: string
    hook?: 'resumed' | 'not_waiting'
  }
}

export const SIGNATURE_HEADER = 'x-parity-signature'
/** Person 2's transport: the shared team secret, sent as is (see lib/integrations/person2.ts). */
export { SECRET_HEADER }

export const caseToken = (caseId: string, fingerprint: string) => `parity:case:${caseId}:${fingerprint}`
export const retestToken = (caseId: string, attempt: string) => `parity:retest:${caseId}:${attempt}`
export const decisionToken = (caseId: string) => `parity:decision:${caseId}`

/** Folds a stored log into state, in stored order. */
export function rebuild(deps: Pick<InboxDeps, 'initialState' | 'reduce'>, caseId: string, events: ParityEvent[]): CaseState {
  let state = deps.initialState(caseId)
  for (const event of events) state = deps.reduce(state, event).state
  return state
}

/**
 * `POST /api/events`: authenticate first, then ingest. Either an `x-parity-signature` HMAC with the key
 * of the writer the body's `owner` names, or Person 2's shared `x-parity-secret` (their webhook sends that).
 */
export async function handleSignedEvent(
  deps: InboxDeps,
  rawBody: string,
  signature: string | null,
  sharedSecret: string | null = null,
): Promise<InboxResult> {
  let raw: unknown
  try {
    raw = JSON.parse(rawBody)
  } catch {
    return { status: 400, body: { outcome: 'invalid', reason: 'not_json' } }
  }
  const owner = typeof raw === 'object' && raw !== null ? (raw as { owner?: unknown }).owner : undefined
  const eventId = typeof raw === 'object' && raw !== null ? (raw as { event_id?: unknown }).event_id : undefined
  const event_id = typeof eventId === 'string' ? eventId : undefined
  if (owner !== 1 && owner !== 2) {
    // Owner 3 events are this service's own; nobody else may write them here.
    return { status: 403, body: { outcome: 'unauthorized', event_id, reason: 'writer_not_accepted' } }
  }
  // The shared secret is Person 2's transport, so it may only carry owner-2 kinds. A decision
  // (owner 1) always needs Person 1's HMAC signature.
  let verified = owner === 2 && Boolean(sharedSecret) && (deps.verifySecret ?? verifySharedSecret)(sharedSecret!)
  try {
    verified = verified || (Boolean(signature) && (await deps.verify(rawBody, signature, owner)))
  } catch {
    // e.g. the writer's key is not configured; say so without naming values
    return { status: 503, body: { outcome: 'unauthorized', event_id, reason: 'verifier_unavailable' } }
  }
  if (!verified) {
    return { status: 401, body: { outcome: 'unauthorized', event_id, reason: 'bad_signature' } }
  }
  return ingest(deps, raw)
}

/** Shared by the HTTP inbox and the Board watcher (which trusts Board identity instead of HMAC). */
export async function ingest(deps: InboxDeps, raw: unknown): Promise<InboxResult> {
  const parsed = deps.parse(normalizeInbound(raw))
  if (!parsed.ok) {
    return {
      status: 422,
      body: { outcome: 'invalid', event_id: parsed.event_id, reason: parsed.reason, detail: parsed.detail },
    }
  }
  const event = parsed.event
  if (event.owner === 3) {
    // Our own events come back through Board replies; they are already in the log.
    return { status: 200, body: { outcome: 'ignored', event_id: event.event_id, reason: 'own_event' } }
  }

  const stored = await deps.store.list(event.case_id)
  const prior = stored.find((e) => e.event_id === event.event_id)
  if (prior) {
    if (canonical(prior) !== canonical(event)) {
      return { status: 409, body: { outcome: 'rejected', event_id: event.event_id, reason: 'event_id_conflict' } }
    }
    // A redelivery. The first delivery may have been stored and then failed to start or wake
    // the workflow, so act again: start() and resume are idempotent by hook token.
    const body: InboxResult['body'] = { outcome: 'duplicate', event_id: event.event_id }
    await act(deps, event, body)
    return { status: 200, body }
  }

  const state = rebuild(deps, event.case_id, stored)
  const result = deps.reduce(state, event, deps.now ? { now: deps.now() } : undefined)

  if (result.outcome === 'duplicate') {
    // e.g. issue.opened redelivered under a new event_id: the existing attempt stands.
    const body: InboxResult['body'] = { outcome: 'duplicate', event_id: event.event_id, reason: result.reason }
    await act(deps, event, body)
    return { status: 200, body }
  }
  // A rejection the reducer still records (e.g. a decision that fails validation) is part of
  // the case's record and has effects (decision.validated with outcome rejected).
  const recorded = result.state.seen?.[event.event_id] !== undefined
  if (result.outcome === 'rejected' && !recorded) {
    return { status: 409, body: { outcome: 'rejected', event_id: event.event_id, reason: result.reason } }
  }

  await deps.store.append(event)
  const problems = deps.applyEffects ? await deps.applyEffects(result.effects, result.state) : []
  if (result.outcome === 'quarantined') {
    return { status: 202, body: { outcome: 'quarantined', event_id: event.event_id, reason: result.reason } }
  }

  const body: InboxResult['body'] =
    result.outcome === 'rejected'
      ? { outcome: 'rejected', event_id: event.event_id, reason: result.reason }
      : { outcome: 'applied', event_id: event.event_id }
  if (problems.length > 0) body.detail = `effects_failed:${problems.length}`
  await act(deps, event, body)
  return { status: 200, body }
}

/** Starts or wakes the workflow for the event's kind. Safe to repeat. */
async function act(deps: InboxDeps, event: ParityEvent, body: InboxResult['body']): Promise<void> {
  switch (event.kind) {
    case 'issue.opened': {
      const run = await deps.startRepair(event, caseToken(event.case_id, event.data.fingerprint))
      body.run_id = run.runId
      if (run.duplicate) body.reason = 'run_exists'
      break
    }
    case 'retest.checked': {
      const resumed = await deps.resume(retestToken(event.case_id, event.data.attempt), event)
      body.hook = resumed ? 'resumed' : 'not_waiting'
      if (resumed) body.run_id = resumed.runId
      break
    }
    case 'decision.recorded': {
      const resumed = await deps.resume(decisionToken(event.case_id), event)
      body.hook = resumed ? 'resumed' : 'not_waiting'
      if (resumed) body.run_id = resumed.runId
      break
    }
  }
}
