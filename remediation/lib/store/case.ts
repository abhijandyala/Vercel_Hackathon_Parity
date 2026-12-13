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
import { sign, SIGNATURE_HEADER } from '@/lib/integrations/signing'
import { eventStore } from './events'
import { rebuild } from './inbox'

/** Sample thread refs (`sample:board:01`) are fixtures, not Board tasks. */
export const isBoardRef = (ref: string | undefined): ref is string => Boolean(ref) && !ref!.startsWith('sample:')

export async function loadState(caseId: string): Promise<CaseState> {
  return rebuild({ initialState, reduce }, caseId, await eventStore().list(caseId))
}

/** POSTs an owner-3 event to Person 2's endpoint when `PERSON2_URL` is set. Never throws. */
export async function forwardToPerson2(event: ParityEvent): Promise<'sent' | 'skipped' | 'failed'> {
  const url = process.env.PERSON2_URL
  if (!url || event.owner !== 3) return 'skipped'
  try {
    const body = JSON.stringify(event)
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [SIGNATURE_HEADER]: sign(body) },
      body,
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) console.warn(`[parity] forward ${event.event_id} to person 2 answered ${res.status}`)
    return res.ok ? 'sent' : 'failed'
  } catch (error) {
    console.warn(`[parity] forward ${event.event_id} to person 2 failed: ${(error as Error).name}`)
    return 'failed'
  }
}

export type PublishExtras = { reply?: ReplyExtras; attachments?: TextAttachment[] }

/** Board reply (idempotent by event_id) in the event's thread, then the Person 2 forward. */
export async function publish(event: ParityEvent, extras: PublishExtras = {}): Promise<void> {
  const threadRef = (event.data as { thread_ref?: string }).thread_ref
  if (isBoardRef(threadRef)) await replyEvent(threadRef, event, extras.reply, extras.attachments)
  await forwardToPerson2(event)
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
 * append, publish, then the reducer's effects. Safe to retry: an event already stored
 * is only re-published (Board and the forward dedupe by event_id).
 */
export async function recordOwn(event: ParityEvent, extras: PublishExtras = {}): Promise<RecordOutcome> {
  const parsed = parseEvent(event)
  if (!parsed.ok) {
    // Contract drift is a bug on our side; record it loudly but keep the case moving.
    console.warn(`[parity] own event ${event.event_id} fails the contract: ${parsed.reason} ${parsed.detail ?? ''}`)
  }
  const store = eventStore()
  if (await store.has(event.case_id, event.event_id)) {
    await publish(event, extras)
    return { outcome: 'exists' }
  }
  const state = rebuild({ initialState, reduce }, event.case_id, await store.list(event.case_id))
  const result = reduce(state, event)
  if (result.outcome === 'rejected' || result.outcome === 'duplicate') {
    console.warn(`[parity] own event ${event.event_id} ${result.outcome}: ${result.reason ?? ''}`)
    return { outcome: result.outcome, reason: result.reason }
  }
  await store.append(event)
  await publish(event, extras)
  await applyEffects(result.effects, result.state)
  return { outcome: result.outcome, reason: result.reason }
}
