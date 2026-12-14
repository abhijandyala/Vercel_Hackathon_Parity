'use client'

import { ArrowRight, CircleAlert, Hourglass, ShieldCheck } from 'lucide-react'

import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { DecisionBar } from '@/components/dashboard/DecisionBar'
import { useDashboard } from '@/components/dashboard/DashboardProvider'
import { Tile } from '@/components/dashboard/ui/Tile'
import { formatCents } from '@/lib/design/status'

import { cohortName } from '../checks/labels'
import { FIX_STATUS, fixState, mainProblem } from './fixView'

const money = (cents?: number) => (cents === undefined ? '–' : formatCents(cents))

/** The one blue tile, compact: the price before and after the fix, one status line, the decision. */
export function FixHero() {
  const { state, provenance } = useDashboard()
  const problem = mainProblem(state)
  const status = fixState(state)
  const Icon =
    status === 'passed'
      ? ShieldCheck
      : status === 'failed' || status === 'blocked'
        ? CircleAlert
        : Hourglass

  return (
    <Tile
      tone="blue"
      className="h-full"
      info="The price an AI agent paid before the fix and after it was tested on a copy of your store."
      title={
        <span className="flex flex-wrap items-center gap-2">
          {problem
            ? `${problem.path === 'agent' ? 'AI agent' : 'Your website'} price for ${cohortName(problem.cohort).toLowerCase()}`
            : 'Your fix'}
          <ProvenanceBadge provenance={provenance} />
        </span>
      }
    >
      <div className="flex flex-1 flex-col justify-end gap-2.5">
        {problem && (
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p
              aria-label={`Before the fix ${money(problem.before)}, after the fix ${money(problem.after)}`}
              className="flex flex-wrap items-center gap-x-3 text-[40px] leading-none font-medium tracking-[-0.04em] tabular-nums"
            >
              <span className="text-white/60 line-through decoration-2">
                {money(problem.before)}
              </span>
              <ArrowRight aria-hidden className="h-[0.55em] w-[0.55em] text-white/70" />
              <span>{money(problem.after)}</span>
            </p>
            {problem.expected !== undefined && (
              <p className="text-[13px] text-white/80">Should be {money(problem.expected)}</p>
            )}
          </div>
        )}
        <p className="flex items-center gap-2 text-[14px] font-medium">
          <Icon aria-hidden className="h-4 w-4" />
          {FIX_STATUS[status]}
        </p>
        {status !== 'none' && <DecisionBar />}
      </div>
    </Tile>
  )
}
