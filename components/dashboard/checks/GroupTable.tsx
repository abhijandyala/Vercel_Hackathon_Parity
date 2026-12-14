'use client'

import { StatusPill } from '@/components/StatusPill'
import { useDashboard } from '@/components/dashboard/DashboardProvider'
import { Tile } from '@/components/dashboard/ui/Tile'
import { checkTimeline, cohorts } from '@/lib/dashboard/selectors'
import { formatCents } from '@/lib/design/status'

import { cohortName, cohortVerdict, labelOf, latestPoint } from './labels'

const COLS = [
  { key: 'expected_cents', name: 'Should be' },
  { key: 'browser_cents', name: 'Your website' },
  { key: 'agent_cents', name: 'AI agent' },
] as const

const HEAD = 'px-3 py-2 text-[12px] font-normal text-ink-muted'

/**
 * The newest check per customer group as one compact table: what each group should pay, what
 * your website charged and what an AI agent was charged. A price that differs is blue, with the
 * gap beside it.
 */
export function GroupTable() {
  const { state } = useDashboard()
  const points = checkTimeline(state)
  const latest = latestPoint(points)
  const names = latest ? cohorts(state).filter((c) => latest.cohorts[c]) : []

  return (
    <Tile
      title="By customer group"
      info="On the newest check: what each customer group should pay, what your website charged and what an AI agent was charged. A price that differs is blue."
      className="h-full"
    >
      {!latest || names.length === 0 ? (
        <p className="rounded-[8px] bg-black/[0.03] px-3 py-3 text-[13px] text-ink-muted">
          No customer group was priced on the newest check.
        </p>
      ) : (
        <div className="flex flex-1 flex-col justify-between gap-3">
          <div className="-mx-3 overflow-x-auto">
            <table aria-label="Newest check by customer group" className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-black/[0.06]">
                  <th scope="col" className={`${HEAD} text-left`}>
                    Customer group
                  </th>
                  {COLS.map((c) => (
                    <th key={c.key} scope="col" className={`${HEAD} text-right`}>
                      {c.name}
                    </th>
                  ))}
                  <th scope="col" className={`${HEAD} text-right`}>
                    Result
                  </th>
                </tr>
              </thead>
              <tbody>
                {names.map((n) => {
                  const q = latest.cohorts[n] ?? {}
                  const expected = q.expected_cents
                  return (
                    <tr key={n} className="border-b border-black/[0.05] last:border-b-0">
                      <th
                        scope="row"
                        className="px-3 py-2.5 text-left font-medium whitespace-nowrap text-ink"
                      >
                        {cohortName(n)}
                      </th>
                      {COLS.map((c) => {
                        const v = q[c.key]
                        const gap =
                          c.key === 'expected_cents' ||
                          v === undefined ||
                          expected === undefined ||
                          v === expected
                            ? undefined
                            : v - expected
                        return (
                          <td
                            key={c.key}
                            className={`px-3 py-2.5 text-right font-mono whitespace-nowrap tabular-nums ${
                              gap === undefined ? 'text-ink' : 'bg-accent-soft/60 text-accent'
                            }`}
                          >
                            {gap !== undefined && (
                              <span className="mr-1.5 text-[11px] font-medium">
                                {gap > 0 ? '+' : '−'}
                                {formatCents(Math.abs(gap))}
                              </span>
                            )}
                            <span className={gap === undefined ? '' : 'font-medium'}>
                              {v === undefined ? '–' : formatCents(v)}
                            </span>
                          </td>
                        )
                      })}
                      <td className="px-3 py-2.5 text-right">
                        <StatusPill status={cohortVerdict(latest, n)} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="text-[12px] text-ink-muted">
            Newest check: {labelOf(points, latest).long.toLowerCase()}
          </p>
        </div>
      )}
    </Tile>
  )
}
