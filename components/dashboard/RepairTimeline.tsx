'use client'

import {
  Check,
  Eye,
  Gavel,
  KanbanSquare,
  RotateCcw,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react'

import { StatusPill } from '@/components/StatusPill'
import {
  attempts,
  decisions,
  issue,
  type AttemptStage,
  type AttemptView,
} from '@/lib/case/selectors'
import { formatAt } from '@/lib/dashboard/views'
import type { Status } from '@/lib/design/status'

import { useDashboard } from './DashboardProvider'
import { plainReason } from './DecisionBar'

const STAGE: Record<AttemptStage, { label: string; tone: string }> = {
  claimed: { label: 'Being prepared', tone: 'bg-idle-soft text-idle' },
  preview_ready: { label: 'Waiting to be checked', tone: 'bg-idle-soft text-idle' },
  retest_failed: { label: "Didn't pass", tone: 'bg-fail-soft text-fail' },
  retest_blocked: { label: "Check couldn't finish", tone: 'bg-blocked-soft text-blocked' },
  retest_review: { label: 'Needs a closer look', tone: 'bg-review-soft text-review' },
  verified: { label: 'Passed: prices match', tone: 'bg-pass-soft text-pass' },
}

const RESULT: Record<AttemptStage, Status> = {
  claimed: 'pending',
  preview_ready: 'pending',
  retest_failed: 'fail',
  retest_blocked: 'blocked',
  retest_review: 'review',
  verified: 'pass',
}

const ORDINAL = ['First', 'Second', 'Third', 'Fourth', 'Fifth']
const tryName = (i: number) => (ORDINAL[i] ? `${ORDINAL[i]} try` : `Try ${i + 1}`)

const DECIDED: Record<string, string> = {
  approve_for_release_review: 'You approved the fix.',
  request_changes: 'You asked for changes.',
  reject: 'You rejected the fix.',
}

function Step({
  icon: Icon,
  title,
  at,
  done,
  bad,
  children,
}: {
  icon: LucideIcon
  title: string
  at?: string
  done: boolean
  bad?: boolean
  children?: React.ReactNode
}) {
  return (
    <li className="relative flex gap-3 pb-3 before:absolute before:top-7 before:bottom-0 before:left-[13px] before:w-px before:bg-black/[0.08] last:pb-0 last:before:hidden">
      <span
        className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
          bad
            ? 'bg-fail text-white'
            : done
              ? 'bg-ink text-white'
              : 'border-2 border-black/10 bg-white text-ink-faint'
        }`}
      >
        <Icon aria-hidden className="h-3.5 w-3.5" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <span className={`text-[13.5px] font-medium ${done ? 'text-ink' : 'text-ink-muted'}`}>
            {title}
          </span>
          {at && (
            <time dateTime={at} className="font-mono text-[12px] text-ink-muted">
              {formatAt(at)}
            </time>
          )}
        </div>
        {children && <div className="text-[13px] leading-[19px] text-ink-muted">{children}</div>}
      </div>
    </li>
  )
}

function AttemptCard({ a, index }: { a: AttemptView; index: number }) {
  const stage = STAGE[a.stage]
  const rejected = a.stage === 'retest_failed'

  return (
    <li className="flex flex-col gap-3 border-t border-black/[0.06] pt-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[14px] font-medium text-ink">{tryName(index)}</span>
        <span className={`rounded-full px-2 py-0.5 text-[12px] font-medium ${stage.tone}`}>
          {stage.label}
        </span>
        {a.isHistorical && <StatusPill status="historical" />}
        {rejected && (
          <span className="ml-auto text-[12px] text-ink-muted">Kept for the record</span>
        )}
      </div>
      <ol>
        <Step icon={Wrench} title="Fix proposed" at={a.claim.at} done />
        <Step icon={Eye} title="Tested on a copy" at={a.preview?.at} done={a.preview !== undefined}>
          {a.preview ? 'Your live store was not touched.' : 'Not yet.'}
        </Step>
        <Step
          icon={RotateCcw}
          title="Checked again"
          at={a.retest?.at}
          done={a.retest !== undefined}
          bad={a.stage === 'retest_failed' || a.stage === 'retest_blocked'}
        >
          {a.retest ? <StatusPill status={RESULT[a.stage]} /> : 'Not yet.'}
        </Step>
      </ol>
    </li>
  )
}

/** Problem found → each try at a fix (proposed → tested on a copy → checked again) → your call. */
export function RepairTimeline() {
  const { state } = useDashboard()
  const opened = issue(state)
  const all = attempts(state)
  const d = decisions(state)

  if (!opened) {
    return (
      <p className="text-[14px] text-ink-muted">
        No problem found yet. A fix starts when a check finds a price that differs.
      </p>
    )
  }

  return (
    <section aria-label="This fix, step by step" className="flex flex-col gap-3">
      <ol>
        <Step icon={KanbanSquare} title="Problem found" at={opened.at} done />
      </ol>
      <ol className="flex flex-col gap-3">
        {all.map((a, i) => (
          <AttemptCard key={a.attempt} a={a} index={i} />
        ))}
      </ol>
      {(d.standing || d.refused.length > 0 || d.historical.length > 0) && (
        <ol className="border-t border-black/[0.06] pt-4">
          {d.standing && (
            <Step icon={Gavel} title="Your decision" at={d.standing.at} done>
              {DECIDED[d.standing.data.decision]} Your live store was not changed.
            </Step>
          )}
          {d.refused.map((r) => (
            <Step
              key={r.event.event_id}
              icon={X}
              title="Decision not saved"
              at={r.event.at}
              done
              bad
            >
              {DECIDED[r.event.data.decision]} {plainReason(r.reason)}
            </Step>
          ))}
          {d.historical.map((h) => (
            <Step
              key={h.event_id}
              icon={Check}
              title="Earlier decision (older pricing rules)"
              at={h.at}
              done
            >
              {DECIDED[h.data.decision]}
            </Step>
          ))}
        </ol>
      )}
    </section>
  )
}
