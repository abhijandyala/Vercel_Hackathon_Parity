/**
 * Builders for the two messages the frontend writes (PRD page 5).
 *
 * The event_id is derived from an idempotency key: a double click, or a retry
 * after a timeout, produces the same event_id, which every owner ignores as a
 * duplicate. So one press can never start two runs or record two decisions.
 */
import { parseEvent } from '@/lib/contract/parse'
import type { DecisionRecorded, RunRequested } from '@/lib/contract/schemas'

const VERSION = '1.0'

type Common = {
  caseId: string
  runId: string
  /** Stable for one intent: one form submission, one approval press. */
  idempotencyKey: string
  /** ISO time in UTC; defaults to now. */
  at?: string
}

function finish<E extends RunRequested | DecisionRecorded>(message: E): E {
  const parsed = parseEvent(message)
  if (!parsed.ok) {
    throw new Error(
      `Refusing to send an invalid ${message.kind}: ${parsed.reason} ${parsed.detail ?? ''}`,
    )
  }

  return message
}

const utcNow = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')

export function buildRunRequested(input: Common & { data: RunRequested['data'] }): RunRequested {
  return finish({
    version: VERSION,
    event_id: `run.requested:${input.idempotencyKey}`,
    case_id: input.caseId,
    run_id: input.runId,
    kind: 'run.requested',
    owner: 1,
    at: input.at ?? utcNow(),
    data: input.data,
  })
}

export function buildDecisionRecorded(
  input: Common & { data: DecisionRecorded['data'] },
): DecisionRecorded {
  return finish({
    version: VERSION,
    event_id: `decision.recorded:${input.idempotencyKey}`,
    case_id: input.caseId,
    run_id: input.runId,
    kind: 'decision.recorded',
    owner: 1,
    at: input.at ?? utcNow(),
    data: input.data,
  })
}
