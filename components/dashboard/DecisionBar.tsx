'use client'

import { Check, Lock, X } from 'lucide-react'
import { useState } from 'react'

import { approval, attempts, currentRequest, decisions } from '@/lib/case/selectors'
import type { Decision } from '@/lib/contract/schemas'
import { words } from '@/lib/dashboard/views'
import { buildDecisionRecorded } from '@/lib/feed/outbound'
import { useWorkspace } from '@/lib/onboarding/workspace'

import { useDashboard } from './DashboardProvider'

const CHOICES: { decision: Decision; label: string; done: string; primary: boolean }[] = [
  {
    decision: 'approve_for_release_review',
    label: 'Approve fix',
    done: 'You approved the fix.',
    primary: true,
  },
  {
    decision: 'request_changes',
    label: 'Ask for changes',
    done: 'You asked for changes.',
    primary: false,
  },
  { decision: 'reject', label: 'Reject', done: 'You rejected the fix.', primary: false },
]

const DONE = Object.fromEntries(CHOICES.map((c) => [c.decision, c.done])) as Record<
  Decision,
  string
>

/** lib/case explains why decisions are off in engineer terms; say it for a store owner. */
const PLAIN: [RegExp, string][] = [
  [/^No run has been requested/, 'Nothing has been checked yet.'],
  [/^No proposed change/, 'No fix has been proposed yet.'],
  [/^Waiting for a preview/, 'The fix is still being prepared.'],
  [/is not the newest preview/, 'A newer fix is waiting to be tested.'],
  [/^Approval needs a retest/, "The fix hasn't been checked again yet."],
  [/used older rules/, 'The fix was checked under older pricing rules. It needs a new check.'],
  [/failed\.$/, "The fix didn't pass its check."],
  [/was blocked\.$/, "The check of the fix couldn't finish."],
  [/needs your review first/, 'The check of the fix needs a closer look first.'],
  [/is incomplete\.$/, 'The check of the fix is missing proof.'],
  [/already recorded/, 'You already decided on this fix.'],
]

export function plainReason(reason: string): string {
  return PLAIN.find(([re]) => re.test(reason))?.[1] ?? reason
}

/** Person 3 needs a reason for anything but an approval. */
const REASON: Record<Decision, string | undefined> = {
  approve_for_release_review: undefined,
  request_changes: 'The store owner asked for changes from the Parity dashboard.',
  reject: 'The store owner rejected the fix from the Parity dashboard.',
}

/** Person 3's answer to the standing decision, on a live case. */
function validationText(state: Parameters<typeof decisions>[0]): string {
  const standing = decisions(state).standing
  if (!standing) {
    return ''
  }
  const answer = state.events
    .filter(
      (e) =>
        e.kind === 'decision.validated' &&
        e.data.attempt === standing.data.attempt &&
        e.data.preview_revision === standing.data.preview_revision,
    )
    .at(-1)
  if (!answer || answer.kind !== 'decision.validated') {
    return 'Confirming your decision…'
  }

  return answer.data.outcome === 'accepted'
    ? 'Confirmed.'
    : `Not accepted${answer.data.reason_code ? `: ${answer.data.reason_code.replaceAll('_', ' ')}` : ''}.`
}

type Result = { ok: true; text: string } | { ok: false; text: string } | null

/**
 * The merchant's decision on the newest verified fix, drawn for the blue hero tile. Every
 * button stays off until lib/case says a decision is allowed, and the reason is shown as plain
 * text. Approving never changes the live store: it sends the fix on to release review.
 */
export function DecisionBar() {
  const { state, send, provenance } = useDashboard()
  const { account } = useWorkspace()
  const [pending, setPending] = useState<Decision | null>(null)
  const [result, setResult] = useState<Result>(null)
  const gate = approval(state)
  const standing = decisions(state).standing
  const reviewer = account?.email || account?.name || 'reviewer'

  async function decide(decision: Decision) {
    if (!gate.canApprove || pending) {
      return
    }
    const chosen = attempts(state).find((a) => a.attempt === gate.attempt)
    const runId = chosen?.retest?.run_id ?? currentRequest(state)?.run_id ?? 'run'
    setPending(decision)
    setResult(null)
    try {
      const message = buildDecisionRecorded({
        caseId: state.caseId,
        runId,
        idempotencyKey: `${state.caseId}:${gate.attempt}:${gate.preview_revision}:${decision}`,
        data: {
          reviewer,
          attempt: gate.attempt,
          preview_revision: gate.preview_revision,
          decision,
          production_changed: false,
          // Person 3 checks the decision against its Board task and the passing retest.
          thread_ref: chosen?.claim.data.thread_ref,
          retest_run_id: chosen?.retest?.run_id,
          reason: REASON[decision],
        },
      })
      const sent = await send(message)
      setResult(
        sent.ok
          ? { ok: true, text: `Saved. ${DONE[decision]}` }
          : { ok: false, text: `Not saved: ${words(sent.reason)}. Nothing changed.` },
      )
    } catch (e) {
      setResult({ ok: false, text: e instanceof Error ? e.message : 'Not saved.' })
    } finally {
      setPending(null)
    }
  }

  return (
    <section aria-labelledby="decision" className="flex flex-col gap-2">
      <h2 id="decision" className="sr-only">
        Your decision
      </h2>
      <div className="flex flex-wrap gap-2">
        {CHOICES.map((c) => (
          <button
            key={c.decision}
            type="button"
            disabled={!gate.canApprove || pending !== null}
            aria-describedby="decision-reason"
            onClick={() => decide(c.decision)}
            className={`inline-flex h-8 items-center rounded-full px-3.5 text-[13px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 ${
              c.primary
                ? 'bg-white text-accent shadow-[0_1px_3px_rgba(0,0,0,.12)] hover:bg-accent-soft'
                : 'bg-white/15 text-white ring-1 ring-white/35 hover:bg-white/25'
            }`}
          >
            {pending === c.decision ? 'Sending…' : c.label}
          </button>
        ))}
      </div>
      <p
        id="decision-reason"
        role="status"
        className="flex items-center gap-2 text-[12.5px] text-white/90"
      >
        {result ? (
          result.ok ? (
            <Check aria-hidden="true" className="h-3.5 w-3.5" />
          ) : (
            <X aria-hidden="true" className="h-3.5 w-3.5" />
          )
        ) : (
          !gate.canApprove && <Lock aria-hidden="true" className="h-3.5 w-3.5" />
        )}
        {result
          ? result.text
          : gate.canApprove
            ? "Approving doesn't change your live store."
            : `Decisions are off: ${plainReason(gate.reason)}`}
      </p>
      {standing && !result && (
        <p className="text-[12.5px] text-white/75">
          {DONE[standing.data.decision]}
          {provenance.kind === 'live' && ` ${validationText(state)}`}
        </p>
      )}
    </section>
  )
}
