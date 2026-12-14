'use client'

import { useState } from 'react'

import { MoneyCell } from '@/components/MoneyCell'
import { StatusPill } from '@/components/StatusPill'
import { checkTimeline, cohorts, type CheckPoint } from '@/lib/dashboard/selectors'
import { checkEvent, cohortQuotes, formatAt, quoteRows, words } from '@/lib/dashboard/views'

import { checkLabels, cohortName, cohortVerdict, type CheckLabel } from './checks/labels'
import { useDashboard } from './DashboardProvider'

type Selected = { event_id: string; cohort: string }

const HEAD = 'px-3 py-2.5 text-[12.5px] font-medium text-ink-muted'

/** One check, one customer group: your website and the AI agent side by side, line by line. */
export function CheckReplay({
  point,
  cohort,
  name,
}: {
  point: CheckPoint
  cohort: string
  name: CheckLabel
}) {
  const { state } = useDashboard()
  const rows = quoteRows(cohortQuotes(checkEvent(state, point.event_id), cohort))
  const differing = rows.filter((r) => r.differs).length
  const group = cohortName(cohort).toLowerCase()

  return (
    <section aria-labelledby="replay-title" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <h3 id="replay-title" className="text-[16px] font-medium text-ink">
          {name.long} · {cohortName(cohort)}
        </h3>
        <StatusPill status={cohortVerdict(point, cohort)} />
        {point.isHistorical && <StatusPill status="historical" />}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-left text-[13px]">
          <caption className="sr-only">
            Your website and AI agent prices for {group}, {name.long.toLowerCase()}
          </caption>
          <thead>
            <tr>
              <th scope="col" className={HEAD}>
                <span className="sr-only">Price line</span>
              </th>
              <th scope="col" className={`${HEAD} text-right`}>
                Should be
              </th>
              <th scope="col" className={`${HEAD} text-right`}>
                Your website
              </th>
              <th scope="col" className={`${HEAD} text-right`}>
                AI agent
              </th>
              <th scope="col" className={HEAD}>
                <span className="sr-only">Difference</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.key}
                data-differs={r.differs || undefined}
                className={`border-t border-black/[0.05] ${r.differs ? 'bg-accent-soft/70' : ''}`}
              >
                <th scope="row" className="px-3 py-2.5 font-medium text-ink">
                  {r.label}
                </th>
                {r.kind === 'money' ? (
                  <>
                    <td className="px-3 py-2.5 text-right text-ink-muted">
                      <MoneyCell cents={r.expected} />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <MoneyCell cents={r.website} />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <MoneyCell cents={r.agent} />
                    </td>
                  </>
                ) : (
                  <>
                    <td className="px-3 py-2.5 text-right text-[13px] text-ink-muted">
                      {r.expected ? words(r.expected) : '–'}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[13px]">
                      {r.website ? words(r.website) : '–'}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[13px]">
                      {r.agent ? words(r.agent) : '–'}
                    </td>
                  </>
                )}
                <td className="px-3 py-2.5 text-right">
                  {r.differs ? (
                    <span className="text-[12.5px] font-medium text-accent">Differs</span>
                  ) : (
                    <span className="text-[12.5px] text-ink-muted">Same</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[13px] text-ink-muted">
        {differing === 0
          ? 'Same price on every line.'
          : `${differing} ${differing === 1 ? 'line differs' : 'lines differ'}.`}
      </p>
    </section>
  )
}

/** Every check as a row, per customer group. Choosing one opens its line-by-line view. */
export function ChecksTable() {
  const { state } = useDashboard()
  const points = checkTimeline(state)
  const labels = checkLabels(points)
  const names = cohorts(state)
  const rows = points.flatMap((p) =>
    names.filter((c) => p.cohorts[c]).map((cohort) => ({ point: p, cohort })),
  )
  const newest = rows.at(-1)
  const [picked, setPicked] = useState<Selected | null>(null)
  const selected =
    rows.find((r) => r.point.event_id === picked?.event_id && r.cohort === picked.cohort) ?? newest
  const nameOf = (p: CheckPoint) => labels.get(p.event_id) ?? { short: 'Check', long: 'Check' }

  if (rows.length === 0) {
    return <p className="text-[13px] text-ink-muted">A check is running. No result yet.</p>
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
          <caption className="sr-only">
            Every check, one row per customer group. Choose a row to see it line by line.
          </caption>
          <thead>
            <tr>
              <th scope="col" className={HEAD}>
                Check
              </th>
              <th scope="col" className={HEAD}>
                Customers
              </th>
              <th scope="col" className={`${HEAD} text-right`}>
                Should be
              </th>
              <th scope="col" className={`${HEAD} text-right`}>
                Your website
              </th>
              <th scope="col" className={`${HEAD} text-right`}>
                AI agent
              </th>
              <th scope="col" className={HEAD}>
                Result
              </th>
              <th scope="col" className={HEAD}>
                When
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ point, cohort }) => {
              const on = selected?.point.event_id === point.event_id && selected.cohort === cohort
              const c = point.cohorts[cohort]!
              const name = nameOf(point)

              return (
                <tr
                  key={`${point.event_id}-${cohort}`}
                  onClick={() => setPicked({ event_id: point.event_id, cohort })}
                  className={`cursor-pointer border-t border-black/[0.05] transition-colors ${
                    on ? 'bg-accent-soft' : 'hover:bg-black/[0.02]'
                  }`}
                >
                  <th scope="row" className="px-3 py-2.5">
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={`Open ${name.long.toLowerCase()} for ${cohort} customers`}
                      onClick={(e) => {
                        e.stopPropagation()
                        setPicked({ event_id: point.event_id, cohort })
                      }}
                      className={`text-left font-medium ${on ? 'text-accent' : 'text-ink'}`}
                    >
                      {name.long}
                    </button>
                  </th>
                  <td className="px-3 py-2.5 capitalize">{cohort}</td>
                  <td className="px-3 py-2.5 text-right text-ink-muted">
                    <MoneyCell cents={c.expected_cents} />
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <MoneyCell cents={c.browser_cents} />
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <MoneyCell cents={c.agent_cents} />
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="flex flex-wrap gap-1.5">
                      <StatusPill status={cohortVerdict(point, cohort)} />
                      {point.isHistorical && <StatusPill status="historical" />}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-[12.5px] whitespace-nowrap text-ink-muted">
                    <time dateTime={point.at}>{formatAt(point.at)}</time>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {selected && (
        <CheckReplay
          point={selected.point}
          cohort={selected.cohort}
          name={nameOf(selected.point)}
        />
      )}
    </div>
  )
}
