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
  responsibility,
  type AttemptStage,
  type AttemptView,
} from '@/lib/case/selectors'
import { formatAt, words } from '@/lib/dashboard/views'

import { useDashboard } from './DashboardProvider'

const STAGE: Record<AttemptStage, { label: string; tone: string }> = {
  claimed: { label: 'Claimed, waiting for a preview', tone: 'bg-idle-soft text-idle' },
  preview_ready: { label: 'Preview ready, waiting for a retest', tone: 'bg-idle-soft text-idle' },
  retest_failed: { label: 'Rejected by the retest', tone: 'bg-fail-soft text-fail' },
  retest_blocked: { label: 'Retest blocked', tone: 'bg-blocked-soft text-blocked' },
  retest_review: { label: 'Retest needs review', tone: 'bg-review-soft text-review' },
  verified: { label: 'Verified by an independent retest', tone: 'bg-pass-soft text-pass' },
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
    <li className="relative flex gap-3 pb-5 before:absolute before:top-8 before:bottom-0 before:left-[15px] before:w-px before:bg-[#e3e3e3] last:pb-0 last:before:hidden">
      <span
        className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${
          bad
            ? 'border-[#f5c1c0] bg-[#fdf1f0] text-[#b42318]'
            : done
              ? 'border-[#bfe0c7] bg-[#eef8f0] text-[#147334]'
              : 'border-dashed border-[#cfcfcf] bg-white text-[#aaa]'
        }`}
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1 pt-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <span className={`text-[14px] font-medium ${done ? 'text-ink' : 'text-ink-muted'}`}>
            {title}
          </span>
          {at && (
            <time dateTime={at} className="font-mono text-[11px] text-ink-muted">
              {formatAt(at)}
            </time>
          )}
        </div>
        {children && <div className="text-[13px] leading-[19px] text-ink-muted">{children}</div>}
      </div>
    </li>
  )
}

function AttemptCard({ a }: { a: AttemptView }) {
  const stage = STAGE[a.stage]
  const rejected = a.stage === 'retest_failed'
  const retest = a.retest?.data

  return (
    <li
      className={`rounded-[24px] border bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,.03),0_18px_44px_rgba(0,0,0,.07)] ${
        rejected ? 'border-[#f1d2cd]' : 'border-black/[0.06]'
      }`}
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="rounded-[6px] bg-[#f0f6fb] px-2 py-1 font-mono text-[12px] font-semibold text-[#262c2e]">
          Attempt {a.attempt}
        </span>
        {a.preview && (
          <span className="rounded-[6px] bg-[#f3f3f3] px-2 py-1 font-mono text-[12px] text-ink-soft">
            Preview {a.preview.data.preview_revision}
          </span>
        )}
        <span className={`rounded-full px-2 py-0.5 text-[12px] font-medium ${stage.tone}`}>
          {stage.label}
        </span>
        {a.isHistorical && <StatusPill status="historical" />}
        {rejected && (
          <span className="ml-auto text-[12px] text-ink-muted">Kept for the record</span>
        )}
      </div>
      <ol>
        <Step icon={Wrench} title="Claimed by repair" at={a.claim.at} done>
          {a.claim.data.operator} · from revision{' '}
          <span className="font-mono">{a.claim.data.source_revision}</span>
        </Step>
        <Step
          icon={Eye}
          title={a.preview ? `Preview ${a.preview.data.preview_revision} ready` : 'Preview'}
          at={a.preview?.at}
          done={a.preview !== undefined}
        >
          {a.preview ? (
            <>
              Changed: {a.preview.data.changed_scope}. Isolated target{' '}
              <span className="font-mono">{a.preview.data.isolated_target}</span>; never production.
            </>
          ) : (
            'Waiting for a preview.'
          )}
        </Step>
        <Step
          icon={RotateCcw}
          title="Independent retest"
          at={a.retest?.at}
          done={a.retest !== undefined}
          bad={a.stage === 'retest_failed' || a.stage === 'retest_blocked'}
        >
          {retest ? (
            <span className="flex flex-wrap items-center gap-2">
              <span>Task</span>
              <StatusPill status={retest.status} />
              <span>control</span>
              <StatusPill status={retest.control_status} />
              <span>· {words(retest.reason)}</span>
            </span>
          ) : a.preview ? (
            'Waiting for the verifier.'
          ) : (
            'Runs once a preview exists.'
          )}
        </Step>
      </ol>
    </li>
  )
}

/** Board task → each repair attempt (claimed → preview → retest) → your decision. */
export function RepairTimeline() {
  const { state } = useDashboard()
  const opened = issue(state)
  const all = attempts(state)
  const owner = responsibility(state)
  const d = decisions(state)

  if (!opened) {
    return (
      <p className="rounded-[24px] border border-dashed border-[#cfcfcf] bg-white px-5 py-4 text-[14px] text-ink-muted">
        No Board task is open. A task opens when the verifier finds a repeatable mismatch.
      </p>
    )
  }

  return (
    <section aria-labelledby="timeline" className="flex flex-col gap-4">
      <h2
        id="timeline"
        className="text-[13px] font-semibold tracking-[0.14em] text-ink-muted uppercase"
      >
        Repair timeline
      </h2>
      <ol className="flex flex-col gap-4">
        <li className="rounded-[24px] border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,.03),0_18px_44px_rgba(0,0,0,.07)]">
          <ol>
            <Step icon={KanbanSquare} title="Board task opened" at={opened.at} done>
              Failed check <span className="font-mono">{opened.data.failed_check}</span> under rules{' '}
              <span className="font-mono">{opened.data.expected_rule}</span>. Allowed scope:{' '}
              {opened.data.allowed_scope}.{owner?.claimant && <> Held by {owner.claimant}.</>}
            </Step>
          </ol>
        </li>
        {all.map((a) => (
          <AttemptCard key={a.attempt} a={a} />
        ))}
        {(d.standing || d.refused.length > 0 || d.historical.length > 0) && (
          <li className="rounded-[24px] border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,.03),0_18px_44px_rgba(0,0,0,.07)]">
            <ol>
              {d.standing && (
                <Step icon={Gavel} title="Your decision" at={d.standing.at} done>
                  {d.standing.data.reviewer}: {words(d.standing.data.decision)} for{' '}
                  <span className="font-mono">{d.standing.data.preview_revision}</span>. Production
                  changed: {d.standing.data.production_changed ? 'yes' : 'no'}.
                </Step>
              )}
              {d.refused.map((r) => (
                <Step
                  key={r.event.event_id}
                  icon={X}
                  title="Decision not applied"
                  at={r.event.at}
                  done
                  bad
                >
                  {words(r.event.data.decision)} for {r.event.data.preview_revision}: {r.reason}
                </Step>
              ))}
              {d.historical.map((h) => (
                <Step
                  key={h.event_id}
                  icon={Check}
                  title="Earlier decision (older rules)"
                  at={h.at}
                  done
                >
                  {words(h.data.decision)} for {h.data.preview_revision}.
                </Step>
              ))}
            </ol>
          </li>
        )}
      </ol>
    </section>
  )
}
