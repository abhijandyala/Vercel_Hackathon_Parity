'use client'

import { coverage, verifiedRepairs } from '@/lib/dashboard/selectors'
import { currentGap, openIssues } from '@/lib/dashboard/views'
import { formatCents } from '@/lib/design/status'

import { useDashboard } from './DashboardProvider'

function Tile({
  label,
  value,
  note,
  tone = 'plain',
}: {
  label: string
  value: React.ReactNode
  note: React.ReactNode
  tone?: 'plain' | 'good' | 'bad'
}) {
  return (
    <li className="relative flex min-h-[200px] flex-col gap-2 overflow-hidden rounded-[24px] border border-black/[0.06] bg-white p-7 shadow-[0_1px_2px_rgba(0,0,0,.03),0_18px_44px_rgba(0,0,0,.07)]">
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[3px]"
        style={{
          background:
            tone === 'good'
              ? 'linear-gradient(90deg,#7fd18a,#a8e2b0)'
              : tone === 'bad'
                ? 'linear-gradient(90deg,#ee8a73,#f4b1a2)'
                : 'linear-gradient(90deg,#6e9ef0,#a9c5f6)',
        }}
      />
      <span className="text-[12px] font-medium tracking-[0.08em] text-ink-muted uppercase">
        {label}
      </span>
      <span className="mt-auto text-[clamp(40px,3.6vw,56px)] leading-none font-medium tracking-[-0.04em] text-ink tabular-nums">
        {value}
      </span>
      <span className="text-[12px] leading-[17px] text-ink-muted">{note}</span>
    </li>
  )
}

/** Four numbers from the live case, each with its denominator or its source in words. */
export function KpiTiles() {
  const { state } = useDashboard()
  const c = coverage(state)
  const open = openIssues(state)
  const verified = verifiedRepairs(state)
  const gap = currentGap(state)

  return (
    <ul aria-label="Key numbers" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Tile
        label="Checks passed"
        value={c ? `${c.passed} of ${c.planned}` : '—'}
        note={
          c
            ? `Planned checks on the newest current run. ${c.notRun} not run yet.`
            : 'No completed check yet.'
        }
        tone={c ? (c.passed === c.planned ? 'good' : 'bad') : 'plain'}
      />
      <Tile
        label="Open issues"
        value={open}
        note="Board tasks without a fix approved for release review."
        tone={open > 0 ? 'bad' : 'plain'}
      />
      <Tile
        label="Fixes verified"
        value={verified}
        note="Previews that passed an independent retest."
        tone={verified > 0 ? 'good' : 'plain'}
      />
      <Tile
        label="Current price gap"
        value={
          gap.kind === 'gap'
            ? formatCents(Math.abs(gap.cents))
            : gap.kind === 'none'
              ? 'No gap'
              : '—'
        }
        note={
          gap.kind === 'gap'
            ? `${gap.path === 'agent' ? 'AI agent' : 'Website'} quote ${gap.cents > 0 ? 'above' : 'below'} what ${gap.cohort} customers should pay, on ${gap.revision}.`
            : gap.kind === 'none'
              ? `Every quote matched what it should be on ${gap.revision}.`
              : 'No comparable quote yet.'
        }
        tone={gap.kind === 'gap' ? 'bad' : gap.kind === 'none' ? 'good' : 'plain'}
      />
    </ul>
  )
}
