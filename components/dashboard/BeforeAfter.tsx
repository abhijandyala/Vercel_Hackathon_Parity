'use client'

import { ArrowRight } from 'lucide-react'

import { StatusPill } from '@/components/StatusPill'
import { cohorts, type CohortPoint } from '@/lib/dashboard/selectors'
import { beforeAfter } from '@/lib/dashboard/views'
import { formatCents } from '@/lib/design/status'

import { cohortName, cohortVerdict } from './checks/labels'
import { useDashboard } from './DashboardProvider'
import { Tile } from './ui/Tile'

const PATHS: { key: 'agent_cents' | 'browser_cents'; label: string }[] = [
  { key: 'agent_cents', label: 'AI agent' },
  { key: 'browser_cents', label: 'Your website' },
]

const money = (cents?: number) => (cents === undefined ? '–' : formatCents(cents))

/** One price, before → after when the fix changed it, with the change underneath. */
function PriceCell({
  before,
  after,
  retested,
}: {
  before?: number
  after?: number
  retested: boolean
}) {
  const now = retested ? after : before
  const changed = after !== undefined && before !== undefined && after !== before
  const d = changed ? after - before : 0

  return (
    <td className="px-3 py-2.5 align-top">
      <span className="flex flex-col gap-0.5">
        <span className="flex items-center gap-1.5 font-mono text-[13px] tabular-nums">
          {changed && (
            <>
              <span className="text-ink-muted line-through">{money(before)}</span>
              <ArrowRight aria-hidden className="h-3 w-3 text-ink-faint" />
            </>
          )}
          <span className={changed ? 'font-medium text-accent' : 'text-ink'}>{money(now)}</span>
        </span>
        {after !== undefined && before !== undefined && (
          <span
            className={`text-[12px] tabular-nums ${changed ? 'text-accent' : 'text-ink-muted'}`}
          >
            {changed ? `${d > 0 ? '+' : '−'}${formatCents(Math.abs(d))}` : 'No change'}
          </span>
        )}
      </span>
    </td>
  )
}

/** Per customer group, one row: each price before the fix and after it, and whether it matches. */
export function BeforeAfter() {
  const { state } = useDashboard()
  const { before, after } = beforeAfter(state)
  const names = cohorts(state)

  if (!before) {
    return null
  }

  return (
    <Tile
      title="Before and after"
      info="What each customer group pays through an AI agent and on your website, before the fix and after it was tested on a copy of your store."
    >
      <div className="-mx-5 overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-y border-black/[0.06] text-[12px] text-ink-muted">
              <th scope="col" className="py-2 pr-3 pl-5 font-normal">
                Customer group
              </th>
              {PATHS.map((p) => (
                <th key={p.key} scope="col" className="px-3 py-2 font-normal">
                  {p.label}
                </th>
              ))}
              <th scope="col" className="px-3 py-2 font-normal">
                Should be
              </th>
              <th scope="col" className="py-2 pr-5 pl-3 font-normal">
                Result
              </th>
            </tr>
          </thead>
          <tbody>
            {names.map((cohort) => {
              const b: CohortPoint | undefined = before.cohorts[cohort]
              const a: CohortPoint | undefined = after?.cohorts[cohort]
              return (
                <tr key={cohort} className="border-b border-black/[0.06] last:border-b-0">
                  <th
                    scope="row"
                    className="py-2.5 pr-3 pl-5 align-top text-[13.5px] font-medium text-ink"
                  >
                    {cohortName(cohort)}
                  </th>
                  {PATHS.map((p) => (
                    <PriceCell
                      key={p.key}
                      before={b?.[p.key]}
                      after={a?.[p.key]}
                      retested={after !== undefined}
                    />
                  ))}
                  <td className="px-3 py-2.5 align-top font-mono text-[13px] text-ink-soft tabular-nums">
                    {money(a?.expected_cents ?? b?.expected_cents)}
                  </td>
                  <td className="py-2.5 pr-5 pl-3 align-top">
                    <StatusPill status={after ? cohortVerdict(after, cohort) : 'pending'} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Tile>
  )
}
