'use client'

import { Lock } from 'lucide-react'
import { useState } from 'react'

import { approval, attempts, currentRequest, decisions } from '@/lib/case/selectors'
import type { Decision } from '@/lib/contract/schemas'
import { words } from '@/lib/dashboard/views'
import { buildDecisionRecorded } from '@/lib/feed/outbound'
import { useWorkspace } from '@/lib/onboarding/workspace'

import { useDashboard } from './DashboardProvider'

const CHOICES: { decision: Decision; label: string; style: string }[] = [
  {
    decision: 'approve_for_release_review',
    label: 'Approve for release review',
    style: 'pill-primary',
  },
  { decision: 'request_changes', label: 'Request changes', style: 'pill-secondary' },
  { decision: 'reject', label: 'Reject', style: 'pill-secondary' },
]

type Result = { ok: true; text: string } | { ok: false; text: string } | null

/**
 * The merchant's decision on the newest verified preview. Every button stays off until
 * lib/case says a decision is allowed, and the reason is shown as text. Approving never
 * changes the live store: it sends the preview to release review.
 */
export function DecisionBar() {
  const { state, send } = useDashboard()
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
    const runId =
      attempts(state).find((a) => a.attempt === gate.attempt)?.retest?.run_id ??
      currentRequest(state)?.run_id ??
      'run'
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
        },
      })
      const sent = await send(message)
      setResult(
        sent.ok
          ? { ok: true, text: `Recorded: ${words(decision)} for ${gate.preview_revision}.` }
          : { ok: false, text: `Not recorded: ${words(sent.reason)}. Nothing was changed.` },
      )
    } catch (e) {
      setResult({ ok: false, text: e instanceof Error ? e.message : 'Not recorded.' })
    } finally {
      setPending(null)
    }
  }

  return (
    <section
      aria-labelledby="decision"
      className="flex flex-col gap-3 rounded-[24px] border border-black/[0.06] bg-white/95 p-5 shadow-[0_1px_2px_rgba(0,0,0,.05),0_18px_40px_rgba(0,0,0,.12)] backdrop-blur"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex min-w-[220px] flex-1 flex-col">
          <h2 id="decision" className="text-[15px] font-medium text-ink">
            Your decision
            {gate.canApprove && (
              <>
                {' '}
                on <span className="font-mono">{gate.preview_revision}</span>
              </>
            )}
          </h2>
          <p className="text-[12.5px] text-ink-muted">
            Approving sends the preview to release review. Your live store is unchanged until a
            person releases it.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {CHOICES.map((c) => (
            <button
              key={c.decision}
              type="button"
              disabled={!gate.canApprove || pending !== null}
              aria-describedby="decision-reason"
              onClick={() => decide(c.decision)}
              className={`pill pill-sm ${c.style} disabled:pointer-events-none disabled:opacity-45 disabled:shadow-none`}
            >
              {pending === c.decision ? 'Sending…' : c.label}
            </button>
          ))}
        </div>
      </div>
      <p
        id="decision-reason"
        role="status"
        className={`flex items-center gap-2 text-[13px] ${
          result ? (result.ok ? 'text-pass' : 'text-fail') : 'text-ink-muted'
        }`}
      >
        {!gate.canApprove && !result && <Lock aria-hidden="true" className="h-3.5 w-3.5" />}
        {result
          ? result.text
          : gate.canApprove
            ? `${gate.preview_revision} passed an independent retest under the current rules. Recorded as ${reviewer}.`
            : `Decisions are off: ${gate.reason}`}
      </p>
      {standing && !result && (
        <p className="text-[12.5px] text-ink-muted">
          Standing decision: {words(standing.data.decision)} for{' '}
          <span className="font-mono">{standing.data.preview_revision}</span> by{' '}
          {standing.data.reviewer}.
        </p>
      )}
    </section>
  )
}
