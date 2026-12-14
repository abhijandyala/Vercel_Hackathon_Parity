/**
 * The case store: one pure function, (state, raw message) -> state.
 *
 * It only validates, de-duplicates, holds back messages whose parent has not
 * arrived (quarantine), and stores the rest. It never decides a verdict:
 * every view of the case is derived by the selectors from the stored set, so
 * arrival order does not change what the merchant sees (PRD page 5).
 */
import { parseEvent, type RejectReason } from '@/lib/contract/parse'
import type { ParityEvent } from '@/lib/contract/schemas'

export type Rejection = {
  event_id?: string
  reason: RejectReason | 'other_case'
  detail?: string
}

export type CaseState = {
  caseId: string
  /** Accepted messages, in arrival order. */
  events: ParityEvent[]
  /** Valid messages waiting for their parent message. */
  quarantine: ParityEvent[]
  /** Messages refused outright. */
  rejected: Rejection[]
  /** event_ids already accepted or quarantined. */
  seen: Readonly<Record<string, true>>
}

export function emptyCase(caseId: string): CaseState {
  return { caseId, events: [], quarantine: [], rejected: [], seen: {} }
}

/** Whether the message this one depends on has been accepted. */
function hasParent(events: readonly ParityEvent[], e: ParityEvent): boolean {
  switch (e.kind) {
    case 'run.requested':
      return true
    case 'run.checked':
      return events.some((p) => p.kind === 'run.requested' && p.run_id === e.run_id)
    case 'issue.opened':
      return events.some((p) => p.kind === 'run.checked' && p.run_id === e.run_id)
    case 'repair.claimed':
      return events.some(
        (p) => p.kind === 'issue.opened' && p.data.thread_ref === e.data.thread_ref,
      )
    case 'preview.ready':
      return events.some(
        (p) =>
          p.kind === 'repair.claimed' &&
          p.data.attempt === e.data.attempt &&
          p.data.thread_ref === e.data.thread_ref,
      )
    case 'retest.checked':
    case 'decision.recorded':
    case 'review.requested':
    case 'decision.validated':
      return events.some(
        (p) =>
          p.kind === 'preview.ready' &&
          p.data.preview_revision === e.data.preview_revision &&
          p.data.attempt === e.data.attempt,
      )
    default:
      // Person 3's bookkeeping notes need no parent.
      return true
  }
}

/** Moves every quarantined message whose parent now exists into the case, repeatedly. */
function release(events: ParityEvent[], quarantine: ParityEvent[]) {
  let accepted = events
  let waiting = quarantine
  let moved = true

  while (moved) {
    moved = false
    const still: ParityEvent[] = []
    for (const e of waiting) {
      if (hasParent(accepted, e)) {
        accepted = [...accepted, e]
        moved = true
      } else {
        still.push(e)
      }
    }
    waiting = still
  }

  return { events: accepted, quarantine: waiting }
}

export function reduceCase(state: CaseState, raw: unknown): CaseState {
  const parsed = parseEvent(raw)
  if (!parsed.ok) {
    const { reason, event_id, detail } = parsed

    return { ...state, rejected: [...state.rejected, { reason, event_id, detail }] }
  }

  const e = parsed.event
  if (e.case_id !== state.caseId) {
    return {
      ...state,
      rejected: [
        ...state.rejected,
        { reason: 'other_case', event_id: e.event_id, detail: e.case_id },
      ],
    }
  }

  // A duplicate event_id has no effect at all: the same state object comes back.
  if (state.seen[e.event_id]) {
    return state
  }
  const seen = { ...state.seen, [e.event_id]: true as const }

  if (!hasParent(state.events, e)) {
    return { ...state, seen, quarantine: [...state.quarantine, e] }
  }

  return { ...state, seen, ...release([...state.events, e], state.quarantine) }
}

/** Applies many messages, as on a reconnect: the authoritative list, then anything new. */
export function reduceAll(state: CaseState, raws: readonly unknown[]): CaseState {
  return raws.reduce<CaseState>(reduceCase, state)
}
