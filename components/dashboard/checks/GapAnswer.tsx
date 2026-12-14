'use client'

import { useDashboard } from '@/components/dashboard/DashboardProvider'
import { Tile } from '@/components/dashboard/ui/Tile'
import { currentGap } from '@/lib/dashboard/views'
import { formatCents } from '@/lib/design/status'

import { cohortName } from './labels'

const GAP_INFO =
  'How far the newest checked price is from what it should be. $0.00 means every shopper got the right price.'

/** The page's one answer, in the blue tile: how far a price is off right now. */
export function GapAnswer() {
  const { state } = useDashboard()
  const gap = currentGap(state)

  let value: string
  let line: string
  let small: string

  if (gap.kind === 'gap') {
    const group = cohortName(gap.cohort).toLowerCase()
    const more = gap.cents > 0 ? 'more' : 'less'
    value = `${gap.cents > 0 ? '+' : '−'}${formatCents(Math.abs(gap.cents))}`
    line =
      gap.path === 'agent'
        ? `AI agents are charged ${more} than ${group} should pay`
        : `Your website charges ${group} ${more} than it should`
    small = 'On the newest check. The differing price is blue in the table.'
  } else if (gap.kind === 'none') {
    value = '$0.00'
    line = 'Every price matches'
    small = 'Your website and AI agents charged what your offers say, for every customer group.'
  } else {
    value = '—'
    line = 'No price to compare yet'
    small = 'The newest check has no result to compare.'
  }

  return (
    <Tile tone="blue" title="Price gap now" info={GAP_INFO} className="h-full">
      <div className="flex flex-1 flex-col justify-end gap-2.5">
        <span className="text-[40px] leading-none font-medium tracking-[-0.04em] tabular-nums">
          {value}
        </span>
        <p className="max-w-[420px] text-[16px] leading-[1.3] font-medium tracking-[-0.01em]">
          {line}
        </p>
        <p className="max-w-[420px] text-[13px] text-white/85">{small}</p>
      </div>
    </Tile>
  )
}
