'use client'

import { ArrowRight, Check, ChevronRight, X } from 'lucide-react'
import { useState } from 'react'

import { useDashboard } from '@/components/dashboard/DashboardProvider'
import { InfoTip } from '@/components/dashboard/ui/InfoTip'
import { Tile } from '@/components/dashboard/ui/Tile'
import { KpiStrip } from '@/components/dashboard/overview/KpiStrip'
import { DEMO_FIXES, type DemoFix, type FixStatus } from '@/lib/dashboard/demoHistory'
import { formatCents } from '@/lib/design/status'

import { FILTERS, STATUS_LABEL, historyStats } from './history'
import { DEMO_NOW, relativeTime, shortAt } from './time'

const PILL: Record<FixStatus, string> = {
  approved: 'bg-accent text-white',
  live: 'bg-pass-soft text-pass',
  rejected: 'bg-idle-soft text-idle',
  failed: 'bg-fail-soft text-fail',
  awaiting: 'bg-transparent text-highlight ring-1 ring-inset ring-highlight/50',
}

export function FixStatusPill({ status }: { status: FixStatus }) {
  return (
    <span
      className={`inline-flex h-[22px] w-fit items-center rounded-full px-2 text-[12px] font-medium whitespace-nowrap ${PILL[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  )
}

function EventLog({ fix }: { fix: DemoFix }) {
  return (
    <div className="flex flex-col gap-3 border-t border-black/[0.06] bg-black/[0.015] px-4 py-4 sm:pl-[116px]">
      <p className="text-[13px] text-ink-soft">
        <span className="font-medium text-ink">What changed: </span>
        {fix.change}
      </p>
      <ol aria-label="Events" className="flex flex-col">
        {fix.steps.map((s, i) => {
          const last = i === fix.steps.length - 1
          return (
            <li key={`${s.at}-${s.label}`} className="relative flex gap-3 pb-3 last:pb-0">
              {!last && (
                <span aria-hidden className="absolute top-5 bottom-0 left-[9px] w-px bg-black/10" />
              )}
              <span
                className={`relative z-10 mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full ${
                  s.ok ? 'bg-pass-soft text-pass' : 'bg-fail-soft text-fail'
                }`}
              >
                {s.ok ? (
                  <Check aria-hidden className="h-3 w-3" />
                ) : (
                  <X aria-hidden className="h-3 w-3" />
                )}
                <span className="sr-only">{s.ok ? 'Passed' : 'Did not pass'}</span>
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:gap-4">
                <time
                  dateTime={s.at}
                  className="w-[92px] shrink-0 font-mono text-[12px] leading-5 text-ink-muted"
                >
                  {shortAt(s.at)}
                </time>
                <div className="flex min-w-0 flex-col">
                  <span
                    className={`text-[13px] leading-5 font-medium ${s.ok ? 'text-ink' : 'text-fail'}`}
                  >
                    {s.label}
                  </span>
                  <span className="text-[13px] leading-5 text-ink-muted">{s.detail}</span>
                </div>
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function Row({ fix, open, onToggle }: { fix: DemoFix; open: boolean; onToggle: () => void }) {
  const panel = `fix-${fix.id}`
  const same = fix.before === fix.after

  return (
    <li className="border-b border-black/[0.06] last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={onToggle}
        className={`grid w-full grid-cols-[88px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-2.5 text-left transition-colors hover:bg-black/[0.02] sm:grid-cols-[88px_minmax(0,1fr)_150px_96px_16px] ${
          open ? 'bg-black/[0.015]' : ''
        }`}
      >
        <FixStatusPill status={fix.status} />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[13.5px] font-medium text-ink">{fix.title}</span>
          <span className="truncate font-mono text-[11.5px] text-ink-muted">{fix.source}</span>
        </span>
        <span className="hidden items-center gap-1.5 justify-self-end font-mono text-[13px] text-ink-soft tabular-nums sm:flex">
          {same ? (
            <span>{formatCents(fix.after)}</span>
          ) : (
            <>
              <span className="text-ink-muted line-through">{formatCents(fix.before)}</span>
              <ArrowRight aria-hidden className="h-3 w-3 text-ink-faint" />
              <span className="text-ink">{formatCents(fix.after)}</span>
            </>
          )}
          <span className="sr-only">
            {same
              ? `Price unchanged at ${formatCents(fix.after)}`
              : `Agent price ${formatCents(fix.before)} to ${formatCents(fix.after)}`}
          </span>
        </span>
        <time
          dateTime={fix.openedAt}
          title={shortAt(fix.openedAt)}
          className="justify-self-end text-[12.5px] whitespace-nowrap text-ink-muted"
        >
          {relativeTime(fix.openedAt, DEMO_NOW)}
        </time>
        <ChevronRight
          aria-hidden
          className={`hidden h-4 w-4 text-ink-faint transition-transform sm:block ${open ? 'rotate-90' : ''}`}
        />
      </button>
      {open && (
        <div id={panel}>
          <EventLog fix={fix} />
        </div>
      )}
    </li>
  )
}

/**
 * Every fix the demo store has seen, newest first, like a deployments list: filter by outcome,
 * open a row for its full event log. Sample data only, so it renders nothing in live mode.
 */
export function FixHistory({ fixes = DEMO_FIXES }: { fixes?: DemoFix[] }) {
  const { demo } = useDashboard()
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all')
  const [open, setOpen] = useState<Set<string>>(() => new Set(fixes[0] ? [fixes[0].id] : []))

  if (!demo) {
    return null
  }

  const stats = historyStats(fixes)
  const shown = filter === 'all' ? fixes : fixes.filter((f) => f.status === filter)
  const count = (f: (typeof FILTERS)[number]) =>
    f === 'all' ? fixes.length : fixes.filter((x) => x.status === f).length
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <Tile
      title="Fix history"
      info="Every fix proposed for your store, newest first. Open one to see each step with its time."
    >
      <div className="flex flex-col gap-3">
        <KpiStrip
          label="Fix totals"
          items={[
            {
              label: 'Fixes proposed',
              value: stats.proposed,
              note: 'Last 6 weeks',
              info: 'Every fix Parity proposed for a price problem it found.',
            },
            {
              label: 'Approved',
              value: stats.approved,
              note: `${stats.live} live`,
              info: 'Fixes you approved. Live ones are already on your store.',
            },
            {
              label: 'Avg time to fix',
              value: stats.avgTimeToFix ?? '–',
              note: 'Problem found to tested fix',
              info: 'How long it takes from finding a price problem to a fix that passed its retest.',
            },
            {
              label: 'Prices corrected',
              value: stats.corrected,
              note: `${formatCents(stats.closedCents)} gap closed`,
              info: 'Prices that now match what shoppers should pay, and the total gap those fixes closed.',
            },
          ]}
        />

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter">
          {FILTERS.map((f) => {
            const on = filter === f
            return (
              <button
                key={f}
                type="button"
                aria-pressed={on}
                onClick={() => setFilter(f)}
                className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-colors ${
                  on
                    ? 'bg-ink text-white'
                    : 'bg-white text-ink-soft ring-1 ring-black/[0.08] hover:bg-black/[0.03]'
                }`}
              >
                {f === 'all' ? 'All' : STATUS_LABEL[f]}
                <span className={`tabular-nums ${on ? 'text-white/70' : 'text-ink-muted'}`}>
                  {count(f)}
                </span>
              </button>
            )
          })}
          <span className="ml-auto flex items-center gap-1.5 text-[12px] text-ink-muted">
            Times in UTC
            <InfoTip text="Each row is one fix. Approved fixes wait for your team to release them; live fixes are on your store." />
          </span>
        </div>

        <ul
          aria-label="Fixes"
          className="overflow-hidden rounded-[8px] border border-black/[0.06] bg-white/70"
        >
          {shown.map((fix) => (
            <Row key={fix.id} fix={fix} open={open.has(fix.id)} onToggle={() => toggle(fix.id)} />
          ))}
          {shown.length === 0 && (
            <li className="px-4 py-6 text-center text-[13px] text-ink-muted">
              No fixes with this status.
            </li>
          )}
        </ul>
      </div>
    </Tile>
  )
}
