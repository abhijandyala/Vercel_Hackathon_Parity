/**
 * The `run.requested` for the team's live case (integration guide, section 1). The live services
 * shop one store set up for the demo, so the request names it; a fresh idempotency key per press
 * gives a fresh event_id, and a double click within one press is still one run.
 */
import type { RunRequested } from '@/lib/contract/schemas'
import { buildRunRequested } from '@/lib/feed/outbound'

/** What the live services were built to check (guide section 1, sample event 01). */
export const LIVE_RUN_DATA: RunRequested['data'] = {
  store_ref: 'sample:luma',
  scenario: 'holiday_offer',
  variant: 'LUMA-100',
  market: 'US',
  currency: 'USD',
  quantity: 1,
  cohort: ['new', 'returning'],
  target_revision: 'B1',
  permission_ref: 'sample:test-only',
  snapshot: 'HOLIDAY-1',
}

/** The next run id: R1 for a fresh case, then R2, R3… so a new press never reuses a run. */
export function nextRunId(existing: readonly { run_id: string }[]): string {
  const used = existing
    .map((e) => /^R(\d+)$/.exec(e.run_id)?.[1])
    .filter((n): n is string => n !== undefined)
    .map(Number)

  return `R${used.length ? Math.max(...used) + 1 : 1}`
}

export function liveRunRequest(
  caseId: string,
  existing: readonly { run_id: string; kind: string }[],
  pressId: string,
): RunRequested {
  return buildRunRequested({
    caseId,
    runId: nextRunId(existing.filter((e) => e.kind === 'run.requested')),
    idempotencyKey: `${caseId}:${pressId}`,
    data: LIVE_RUN_DATA,
  })
}
