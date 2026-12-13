/**
 * Case-level operations shared by the inbox routes and the repair workflow's steps:
 * rebuilding state from the log, recording Person 3's own events through the reducer,
 * and publishing (Board reply in the task thread + signed forward to Person 2).
 *
 * The reducer is the single source of derived Person 3 events (review.requested,
 * decision.validated, repair.escalated at the attempt cap). Its `emit` effects are
 * appended here; its `board_post` effects become Board replies.
 */
import { EMIT_VERSION, parseEvent, type ParityEvent } from '@/lib/domain/contract'
import { nowUtc, p3EventId } from '@/lib/domain/ids'
import { reduce, type Effect } from '@/lib/domain/reducer'
import { initialState, type CaseState } from '@/lib/domain/state'
import { replyEvent, type ReplyExtras, type TextAttachment } from '@/lib/integrations/board'
import { forwardEvent, type ForwardResult } from '@/lib/integrations/person2'
import { eventStore } from './events'
import { redact } from './redact'
import { rebuild } from './inbox'

/** Sample thread refs (`sample:board:01`) are fixtures, not Board tasks. */
export const isBoardRef = (ref: string | undefined): ref is string => Boolean(ref) && !ref!.startsWith('sample:')

export async function loadState(caseId: string): Promise<CaseState> {
  return rebuild({ initialState, reduce }, caseId, await eventStore().list(caseId))
}

/**
 * Sends `repair.claimed` / `preview.ready` to Person 2 in their protocol (`PERSON2_URL`,
 * `x-parity-secret`); other kinds stay ours. Never throws. See lib/integrations/person2.ts.
 */
export async function forwardToPerson2(event: ParityEvent): Promise<ForwardResult> {
  const r = await forwardEvent(event)
  if (r.status === 'failed') console.warn(`[parity] forward ${event.event_id} to person 2 failed: ${r.http ?? ''} ${r.reason}`)
  if (r.status === 'pending') console.warn(`[parity] forward ${event.event_id} to person 2 still running after timeout`)
  if (r.status === 'sent' && r.result && r.result !== 'accepted')
    console.warn(`[parity] person 2 ${r.result} ${event.event_id}: ${r.reason ?? ''}`)
  return r
}

export type PublishExtras = { reply?: ReplyExtras; attachments?: TextAttachment[] }

/**
 * Board reply (idempotent by event_id) in the event's thread, then the Person 2 forward.
 * What leaves the service is redacted first (a gate violation can quote a credential).
 */
export async function publish(event: ParityEvent, extras: PublishExtras = {}): Promise<void> {
  const safe = redact(event)
  const threadRef = (safe.data as { thread_ref?: string }).thread_ref
  const attachments = extras.attachments?.map((a) => ({ ...a, text: redact(a.text) }))
  if (isBoardRef(threadRef)) await replyEvent(threadRef, safe, extras.reply, attachments)
  await forwardToPerson2(safe)
}

/**
 * Applies the reducer's effects: `emit` → append + publish (Board reply + Person 2);
 * `retire_preview` → record preview.retired for that revision. `board_post` is covered by
 * publish(); `claim_task` and `start_attempt` are the workflow's (it re-reads state).
 * Errors are collected and logged, not thrown: the triggering event is already stored.
 */
export async function applyEffects(effects: Effect[], state: CaseState): Promise<string[]> {
  const problems: string[] = []
  for (const effect of effects) {
    try {
      if (effect.type === 'emit') {
        await eventStore().append(effect.event)
        await publish(effect.event)
      } else if (effect.type === 'retire_preview') {
        const attempt = state.attempts.find((a) => a.preview?.preview_revision === effect.previewRevision)
        if (!attempt || !state.issue) continue
        await recordOwn({
          version: EMIT_VERSION,
          event_id: p3EventId(state.case_id, attempt.attempt, 'preview.retired'),
          case_id: state.case_id,
          run_id: state.issue.run_id,
          kind: 'preview.retired',
          owner: 3,
          at: nowUtc(),
          data: {
            thread_ref: state.issue.thread_ref,
            attempt: attempt.attempt,
            preview_revision: effect.previewRevision,
            reason: effect.reason,
          },
        })
      }
    } catch (error) {
      problems.push(`${effect.type}: ${(error as Error).message}`)
    }
  }
  for (const p of problems) console.warn(`[parity] effect failed ${p}`)
  return problems
}

export type RecordOutcome = { outcome: 'applied' | 'duplicate' | 'quarantined' | 'rejected' | 'exists'; reason?: string }

/**
 * Records one of Person 3's own events: contract check, reduce against the stored log,
 * append, apply the reducer's effects (derived events are stored before anything is
 * published), then publish. Safe to retry: an event already stored is re-published as
 * STORED (a retried step rebuilds it with a fresh `at`), and its effects are re-derived
 * and re-applied (appends and Board replies dedupe by event_id). Throws when an effect
 * failed, so the calling step retries.
 */
export async function recordOwn(event: ParityEvent, extras: PublishExtras = {}): Promise<RecordOutcome> {
  const parsed = parseEvent(event)
  if (!parsed.ok) {
    // Contract drift is a bug on our side; record it loudly but keep the case moving.
    console.warn(`[parity] own event ${event.event_id} fails the contract: ${parsed.reason} ${parsed.detail ?? ''}`)
  }
  const store = eventStore()
  const stored = await store.list(event.case_id)
  const at = stored.findIndex((e) => e.event_id === event.event_id)
  if (at >= 0) {
    const original = stored[at]
    const before = rebuild({ initialState, reduce }, event.case_id, stored.slice(0, at))
    const again = reduce(before, original)
    const problems = await applyEffects(again.effects, again.state)
    await publish(original, extras)
    throwIfProblems(original.event_id, problems)
    return { outcome: 'exists' }
  }
  const state = rebuild({ initialState, reduce }, event.case_id, stored)
  const result = reduce(state, event)
  if (result.outcome === 'rejected' || result.outcome === 'duplicate') {
    console.warn(`[parity] own event ${event.event_id} ${result.outcome}: ${result.reason ?? ''}`)
    return { outcome: result.outcome, reason: result.reason }
  }
  await store.append(event)
  const problems = await applyEffects(result.effects, result.state)
  await publish(event, extras)
  throwIfProblems(event.event_id, problems)
  return { outcome: result.outcome, reason: result.reason }
}

function throwIfProblems(eventId: string, problems: string[]) {
  if (problems.length > 0) throw new Error(`effects of ${eventId} failed: ${problems.join('; ')}`)
}
