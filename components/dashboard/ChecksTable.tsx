'use client'

import { useState } from 'react'

import { MoneyCell } from '@/components/MoneyCell'
import { StatusPill } from '@/components/StatusPill'
import { checkTimeline, cohorts, type CheckPoint } from '@/lib/dashboard/selectors'
import { checkEvent, cohortQuotes, formatAt, quoteRows, words } from '@/lib/dashboard/views'

import { useDashboard } from './DashboardProvider'

type Selected = { event_id: string; cohort: string }

/** One check, one customer group: the website and the agent side by side, row by row. */
export function CheckReplay({ point, cohort }: { point: CheckPoint; cohort: string }) {
  const { state } = useDashboard()
  const event = checkEvent(state, point.event_id)
  const quotes = cohortQuotes(event, cohort)
  const rows = quoteRows(quotes)
  const differing = rows.filter((r) => r.differs).length
  const evidence = event?.data.observed[cohort]?.evidence_refs ?? []

  return (
    <section
      aria-labelledby="replay-title"
      className="relative rounded-[24px] border border-black/[0.06] bg-white shadow-[0_1px_2px_rgba(0,0,0,.04),0_14px_34px_rgba(0,0,0,.08)]"
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-[#ececec] px-5 py-4">
        <div className="flex flex-col">
          <h2 id="replay-title" className="text-[16px] font-medium text-ink">
            <span className="font-mono">{point.revision}</span> ·{' '}
            <span className="capitalize">{cohort}</span> customers
          </h2>
          <span className="text-[12px] text-ink-muted">
            {point.kind === 'baseline' ? 'Baseline' : 'Retest of a preview'} · {formatAt(point.at)}{' '}
            · verifier reason: {words(point.reason)}
          </span>
        </div>
        <span className="ml-auto flex items-center gap-2">
          <StatusPill status={point.status} />
          {point.isHistorical && <StatusPill status="historical" />}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-left text-[14px]">
          <caption className="sr-only">
            Website and AI agent quotes for {cohort} customers on {point.revision}
          </caption>
          <thead>
            <tr className="text-[11px] tracking-[0.06em] text-ink-muted uppercase">
              <th scope="col" className="px-5 py-2.5 font-medium">
                Quote line
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">
                Should be
              </th>
              <th scope="col" className="bg-[#f5f8fe] px-3 py-2.5 text-right font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#6e9ef0]" />
                  Website
                </span>
              </th>
              <th scope="col" className="bg-[#f8f5fe] px-3 py-2.5 text-right font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#b39ae8]" />
                  AI agent
                </span>
              </th>
              <th scope="col" className="px-5 py-2.5 font-medium">
                <span className="sr-only">Difference</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.key}
                data-differs={r.differs || undefined}
                className={`border-t border-[#f0f0f0] ${r.differs ? 'bg-fail-soft/45' : ''}`}
              >
                <th scope="row" className="px-5 py-3 font-medium text-ink">
                  {r.label}
                </th>
                {r.kind === 'money' ? (
                  <>
                    <td className="px-3 py-3 text-right text-ink-muted">
                      <MoneyCell cents={r.expected} />
                    </td>
                    <td className="bg-[#f5f8fe]/60 px-3 py-3 text-right">
                      <MoneyCell cents={r.website} />
                    </td>
                    <td className="bg-[#f8f5fe]/60 px-3 py-3 text-right">
                      <MoneyCell cents={r.agent} />
                    </td>
                  </>
                ) : (
                  <>
                    <td className="px-3 py-3 text-right font-mono text-[12px] text-ink-muted">
                      {r.expected ? words(r.expected) : '–'}
                    </td>
                    <td className="bg-[#f5f8fe]/60 px-3 py-3 text-right font-mono text-[12px]">
                      {r.website ? words(r.website) : '–'}
                    </td>
                    <td className="bg-[#f8f5fe]/60 px-3 py-3 text-right font-mono text-[12px]">
                      {r.agent ? words(r.agent) : '–'}
                    </td>
                  </>
                )}
                <td className="px-5 py-3">
                  {r.differs ? (
                    <span className="inline-flex rounded-full bg-fail-soft px-2 py-0.5 text-[11.5px] font-medium text-fail">
                      ≠ Differs
                    </span>
                  ) : (
                    <span className="text-[11.5px] text-ink-muted">Same</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#ececec] px-5 py-3 text-[12px] text-ink-muted">
        <span>
          {differing === 0
            ? 'Website and agent were quoted the same on every line.'
            : `${differing} ${differing === 1 ? 'line differs' : 'lines differ'} between the website and the agent.`}
        </span>
        {evidence.length > 0 && (
          <span className="ml-auto font-mono text-[11px]">Evidence: {evidence.join(' · ')}</span>
        )}
      </div>
    </section>
  )
}

/** Every check as a row, per customer group. Selecting one opens its side-by-side replay. */
export function ChecksTable() {
  const { state } = useDashboard()
  const points = checkTimeline(state)
  const names = cohorts(state)
  const rows = points.flatMap((p) =>
    names.filter((c) => p.cohorts[c]).map((cohort) => ({ point: p, cohort })),
  )
  const newest = rows.at(-1)
  const [picked, setPicked] = useState<Selected | null>(null)
  const selected =
    rows.find((r) => r.point.event_id === picked?.event_id && r.cohort === picked.cohort) ??
    (newest ? { point: newest.point, cohort: newest.cohort } : undefined)

  if (rows.length === 0) {
    return (
      <p className="rounded-[24px] border border-dashed border-[#cfcfcf] bg-white px-5 py-4 text-[14px] text-ink-muted">
        A check was requested; no result has come back yet.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="overflow-x-auto rounded-[24px] border border-black/[0.06] bg-white shadow-[0_1px_2px_rgba(0,0,0,.03),0_18px_44px_rgba(0,0,0,.07)]">
        <table className="w-full min-w-[820px] border-collapse text-left text-[14px]">
          <caption className="sr-only">
            Every check, one row per customer group. Choose a row to compare the website and the
            agent.
          </caption>
          <thead>
            <tr className="border-b border-[#ececec] text-[11px] tracking-[0.06em] text-ink-muted uppercase">
              <th scope="col" className="px-5 py-3 font-medium">
                Revision
              </th>
              <th scope="col" className="px-3 py-3 font-medium">
                Kind
              </th>
              <th scope="col" className="px-3 py-3 font-medium">
                Customers
              </th>
              <th scope="col" className="px-3 py-3 text-right font-medium">
                Should be
              </th>
              <th scope="col" className="px-3 py-3 text-right font-medium">
                Website
              </th>
              <th scope="col" className="px-3 py-3 text-right font-medium">
                AI agent
              </th>
              <th scope="col" className="px-3 py-3 font-medium">
                Status
              </th>
              <th scope="col" className="px-5 py-3 font-medium">
                Time
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ point, cohort }) => {
              const on = selected?.point.event_id === point.event_id && selected.cohort === cohort
              const c = point.cohorts[cohort]!

              return (
                <tr
                  key={`${point.event_id}-${cohort}`}
                  onClick={() => setPicked({ event_id: point.event_id, cohort })}
                  className={`cursor-pointer border-b border-[#f0f0f0] transition-colors last:border-b-0 ${
                    on ? 'bg-[#eef5fc]' : 'hover:bg-[#fafafa]'
                  }`}
                >
                  <th scope="row" className="px-5 py-3">
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={`Open ${point.revision} for ${cohort} customers`}
                      onClick={(e) => {
                        e.stopPropagation()
                        setPicked({ event_id: point.event_id, cohort })
                      }}
                      className={`font-mono text-[13px] font-semibold ${on ? 'text-accent' : 'text-ink'} link-dotted`}
                    >
                      {point.revision}
                    </button>
                  </th>
                  <td className="px-3 py-3 text-ink-soft capitalize">{point.kind}</td>
                  <td className="px-3 py-3 capitalize">{cohort}</td>
                  <td className="px-3 py-3 text-right text-ink-muted">
                    <MoneyCell cents={c.expected_cents} />
                  </td>
                  <td className="px-3 py-3 text-right">
                    <MoneyCell cents={c.browser_cents} />
                  </td>
                  <td className="px-3 py-3 text-right">
                    <MoneyCell cents={c.agent_cents} />
                  </td>
                  <td className="px-3 py-3">
                    <span className="flex flex-wrap gap-1.5">
                      <StatusPill status={point.status} />
                      {point.isHistorical && <StatusPill status="historical" />}
                    </span>
                  </td>
                  <td className="px-5 py-3 font-mono text-[11.5px] whitespace-nowrap text-ink-muted">
                    <time dateTime={point.at}>{formatAt(point.at)}</time>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {selected && <CheckReplay point={selected.point} cohort={selected.cohort} />}
    </div>
  )
}
