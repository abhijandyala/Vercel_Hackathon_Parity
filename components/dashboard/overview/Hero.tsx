'use client'

import Link from 'next/link'

import { attempts } from '@/lib/case/selectors'
import type { CaseState } from '@/lib/case/reducer'
import { checkTimeline, cohorts, headline, quoteGap } from '@/lib/dashboard/selectors'
import { currentGap } from '@/lib/dashboard/views'
import { formatCents } from '@/lib/design/status'

import { useDashboard } from '../DashboardProvider'
import { Tile } from '../ui/Tile'

import { customers } from './plain'

/** Whether any current check found an AI agent or website quote off the right price. */
function hadGap(state: CaseState): boolean {
  const names = cohorts(state)

  return checkTimeline(state)
    .filter((p) => !p.isHistorical)
    .some((p) =>
      names.some((c) =>
        (['agent', 'browser'] as const).some((path) => {
          const gap = quoteGap(p, c, path)
          return gap !== undefined && gap !== 0
        }),
      ),
    )
}

function signed(cents: number): string {
  return `${cents > 0 ? '+' : '−'}${formatCents(Math.abs(cents))}`
}

/** The one-line answer: do AI agents get the same price as shoppers? */
export function Hero() {
  const { state } = useDashboard()
  const gap = currentGap(state)
  const latest = checkTimeline(state)
    .filter((p) => !p.isHistorical)
    .at(-1)

  let value: string
  let line: string
  let small: string | undefined
  let action: { href: string; label: string } | undefined

  if (gap.kind === 'none') {
    value = '$0.00'
    line = 'AI agents now pay what shoppers pay'
    small =
      hadGap(state) && latest?.kind === 'retest'
        ? 'Fixed · verified by an independent retest'
        : 'Every price matched on the latest check'
  } else if (gap.kind === 'gap') {
    const more = gap.cents > 0 ? 'more' : 'less'
    value = signed(gap.cents)
    line =
      gap.path === 'agent'
        ? `AI agents are charged ${more} than ${customers(gap.cohort)} should pay`
        : `Your website charges ${customers(gap.cohort)} ${more} than it should`
    action =
      attempts(state).length > 0
        ? { href: '/dashboard/fixes', label: 'See the fix' }
        : { href: '/dashboard/checks', label: 'See the check' }
  } else {
    value = '—'
    line =
      headline(state).tone === 'blocked'
        ? 'The latest check was blocked'
        : 'No price to compare yet'
    action = { href: '/dashboard/checks', label: 'See the check' }
  }

  return (
    <Tile
      tone="blue"
      title="Price gap for AI agents"
      info="The difference between what an AI shopping agent is charged and what a shopper on your website should pay, on the newest check."
      className="h-full"
    >
      <div className="flex flex-1 flex-col justify-end gap-2.5">
        <span className="text-[40px] leading-none font-medium tracking-[-0.04em] tabular-nums">
          {value}
        </span>
        <p className="max-w-[420px] text-[16px] leading-[1.3] font-medium tracking-[-0.01em]">
          {line}
        </p>
        {small && <p className="text-[13px] text-white/85">{small}</p>}
        {action && (
          <Link
            href={action.href}
            className="self-start rounded-full bg-white px-3.5 py-1.5 text-[13px] font-medium text-accent shadow-[0_2px_8px_rgba(0,0,0,.12)] transition-colors hover:bg-accent-soft"
          >
            {action.label}
          </Link>
        )}
        <p className="text-[12px] text-white/70">
          <span>Impact not measured</span> · a price gap is a finding, not a lost sale.
        </p>
      </div>
    </Tile>
  )
}
