'use client'

import { MoneyCell } from '@/components/MoneyCell'
import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { StatusPill } from '@/components/StatusPill'
import { LUMA_01_EVENTS } from '@/fixtures/luma-01'
import {
  approval,
  attempts,
  baseline,
  currentRequest,
  decisions,
  issue,
  responsibility,
  type AttemptView,
} from '@/lib/case/selectors'
import { useCase } from '@/lib/case/useCase'
import type { CheckStatus } from '@/lib/contract/schemas'
import type { Status } from '@/lib/design/status'
import { createFixtureFeed } from '@/lib/feed/feed'

// Phase 0 runs on the LUMA-01 fixture. Phase 8 swaps in the live feed.
const FEED = createFixtureFeed(LUMA_01_EVENTS)

const CHECK_STATUS: Record<CheckStatus, Status> = {
  pass: 'pass',
  fail: 'fail',
  blocked: 'blocked',
  review: 'review',
}

const STAGE: Record<AttemptView['stage'], { status: Status; words: string }> = {
  claimed: { status: 'pending', words: 'Claimed, preview not ready' },
  preview_ready: { status: 'pending', words: 'Preview ready, retest pending' },
  retest_failed: { status: 'fail', words: 'Retest failed' },
  retest_blocked: { status: 'blocked', words: 'Retest blocked' },
  retest_review: { status: 'review', words: 'Retest needs review' },
  verified: { status: 'pass', words: 'Verified preview' },
}

/**
 * Phase 0's plain-text view of a case: everything the case store derives, so the
 * whole story can be checked before the real screens exist (Phases 4-6).
 */
export function CaseSummary({ caseId }: { caseId: string }) {
  const { state, status, provenance } = useCase(FEED, caseId, LUMA_01_EVENTS)
  const request = currentRequest(state)
  const base = baseline(state)
  const opened = issue(state)
  const owner = responsibility(state)
  const all = attempts(state)
  const gate = approval(state)
  const decided = decisions(state)
  const failedCohort = base?.isHistorical ? undefined : opened?.data.failed_check.split('.')[0]

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Case {caseId}</h1>
        <ProvenanceBadge provenance={provenance} />
        <span className="text-xs text-ink-muted">Feed: {status}</span>
      </div>

      <section aria-labelledby="request" className="flex flex-col gap-1 text-sm">
        <h2 id="request" className="text-xl font-semibold">
          Request
        </h2>
        {request ? (
          <p>
            Run {request.run_id}: {request.data.scenario} for {request.data.variant}, quantity{' '}
            {request.data.quantity}, {request.data.currency}, {request.data.market}, cohorts{' '}
            {request.data.cohort.join(' and ')}, on {request.data.target_revision} under{' '}
            {request.data.snapshot}.
          </p>
        ) : (
          <p className="text-ink-muted">No run requested yet.</p>
        )}
      </section>

      <section aria-labelledby="baseline" className="flex flex-col gap-2 text-sm">
        <h2 id="baseline" className="text-xl font-semibold">
          Baseline check
        </h2>
        {base?.check ? (
          <>
            <p className="flex flex-wrap items-center gap-2">
              <StatusPill
                status={base.isHistorical ? 'historical' : CHECK_STATUS[base.check.data.status]}
              />
              on {base.check.data.target_revision}, reason {base.check.data.reason}, control{' '}
              {base.check.data.control_status}.
            </p>
            <table className="w-full max-w-lg text-left">
              <thead>
                <tr className="text-ink-muted">
                  <th className="py-1 font-medium">Shopper</th>
                  <th className="py-1 font-medium">Browser simulation</th>
                  <th className="py-1 font-medium">Agent path</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(base.check.data.observed).map(([cohort, seen]) => {
                  // Person 2 names the failed check ("new.agent_tool.discount_cents");
                  // the UI highlights that cohort and never compares prices itself.
                  const isFailedRow = failedCohort === cohort

                  return (
                    <tr key={cohort} className={isFailedRow ? 'bg-highlight-soft' : undefined}>
                      <td className="py-1">
                        {cohort}
                        {isFailedRow && (
                          <span className="ml-2 text-xs text-highlight">Quote gap</span>
                        )}
                      </td>
                      <td className="py-1">
                        <MoneyCell cents={seen.browser?.line_cents} />
                      </td>
                      <td className="py-1">
                        <MoneyCell cents={seen.agent_tool?.line_cents} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </>
        ) : (
          <p className="text-ink-muted">No baseline result yet.</p>
        )}
      </section>

      <section aria-labelledby="issue" className="flex flex-col gap-1 text-sm">
        <h2 id="issue" className="text-xl font-semibold">
          Issue and responsibility
        </h2>
        {opened ? (
          <p>
            Task {opened.data.thread_ref}: failed check {opened.data.failed_check}, rule{' '}
            {opened.data.expected_rule}, allowed scope &ldquo;{opened.data.allowed_scope}&rdquo;.
          </p>
        ) : (
          <p className="text-ink-muted">No issue opened.</p>
        )}
        {owner && (
          <p>
            Claimed by {owner.claimant ?? 'nobody yet'}. Latest activity: {owner.latest.kind} at{' '}
            {owner.latest.at}.
          </p>
        )}
      </section>

      <section aria-labelledby="attempts" className="flex flex-col gap-2 text-sm">
        <h2 id="attempts" className="text-xl font-semibold">
          Repair attempts
        </h2>
        {all.length === 0 && <p className="text-ink-muted">No repair attempts yet.</p>}
        <ol className="flex flex-col gap-2">
          {all.map((a) => {
            const stage = STAGE[a.stage]

            return (
              <li key={a.attempt} className="flex flex-wrap items-center gap-2">
                <StatusPill status={a.isHistorical ? 'historical' : stage.status} />
                <span>
                  {a.attempt}
                  {a.preview ? ` → ${a.preview.data.preview_revision}` : ''}: {stage.words}
                  {a.retest
                    ? ` (${a.retest.data.reason}, control ${a.retest.data.control_status})`
                    : ''}
                </span>
              </li>
            )
          })}
        </ol>
      </section>

      <section aria-labelledby="decision" className="flex flex-col gap-2 text-sm">
        <h2 id="decision" className="text-xl font-semibold">
          Decision
        </h2>
        <p>
          {gate.canApprove
            ? `Approve for release review is available for ${gate.preview_revision}.`
            : `Approve for release review is unavailable: ${gate.reason}`}
        </p>
        {decided.standing && (
          <p>
            Recorded: {decided.standing.data.decision} for {decided.standing.data.preview_revision}{' '}
            by {decided.standing.data.reviewer}. Production changed:{' '}
            {String(decided.standing.data.production_changed)}.
          </p>
        )}
        {decided.refused.map((r) => (
          <p key={r.event.event_id}>
            Refused decision for {r.event.data.preview_revision}: {r.reason}
          </p>
        ))}
        {decided.historical.map((h) => (
          <p key={h.event_id}>Historical decision for {h.data.preview_revision} (earlier rules).</p>
        ))}
        <p className="text-ink-muted">Impact not measured.</p>
      </section>

      {process.env.NODE_ENV !== 'production' && (
        <details className="text-xs text-ink-muted">
          <summary>Event log (development only)</summary>
          <ol className="mt-2 font-mono">
            {state.events.map((e) => (
              <li key={e.event_id}>
                {e.at} {e.kind} {e.event_id} {e.run_id}
              </li>
            ))}
          </ol>
          <p className="mt-2">
            Waiting for a parent: {state.quarantine.length}. Rejected: {state.rejected.length}.
          </p>
        </details>
      )}
    </div>
  )
}
