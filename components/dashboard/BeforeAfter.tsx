'use client'

import { MoneyCell } from '@/components/MoneyCell'
import { StatusPill } from '@/components/StatusPill'
import { cohorts, type CohortPoint } from '@/lib/dashboard/selectors'
import { beforeAfter } from '@/lib/dashboard/views'
import { formatCents } from '@/lib/design/status'

import { useDashboard } from './DashboardProvider'

const ROWS: { key: keyof CohortPoint; label: string }[] = [
  { key: 'expected_cents', label: 'Should be' },
  { key: 'browser_cents', label: 'Website' },
  { key: 'agent_cents', label: 'AI agent' },
]

function Delta({ before, after }: { before?: number; after?: number }) {
  if (before === undefined || after === undefined) {
    return <span className="text-ink-muted">–</span>
  }
  const d = after - before
  if (d === 0) {
    return <span className="text-[12px] text-ink-muted">No change</span>
  }

  return (
    <span className="font-mono text-[12.5px] font-medium tabular-nums text-ink">
      {d > 0 ? '+' : '−'}
      {formatCents(Math.abs(d))}
    </span>
  )
}

/** The baseline check against the newest retest, per customer group, with the change. */
export function BeforeAfter() {
  const { state } = useDashboard()
  const { before, after } = beforeAfter(state)
  const names = cohorts(state)

  if (!before) {
    return null
  }

  return (
    <section aria-labelledby="before-after" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="before-after"
          className="text-[13px] font-semibold tracking-[0.14em] text-ink-muted uppercase"
        >
          Before / after
        </h2>
        <span className="text-[12px] text-ink-muted">
          Baseline <span className="font-mono">{before.revision}</span> against{' '}
          {after ? (
            <>
              the newest retest, <span className="font-mono">{after.revision}</span>
            </>
          ) : (
            'a retest that has not run yet'
          )}
        </span>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {names.map((cohort) => (
          <div
            key={cohort}
            className="overflow-hidden rounded-[24px] border border-black/[0.06] bg-white shadow-[0_1px_2px_rgba(0,0,0,.03),0_18px_44px_rgba(0,0,0,.07)]"
          >
            <table className="w-full border-collapse text-left text-[14px]">
              <caption className="border-b border-[#ececec] px-5 py-3 text-left text-[14px] font-medium text-ink">
                {cohort.charAt(0).toUpperCase() + cohort.slice(1)} customers
              </caption>
              <thead>
                <tr className="text-[11px] tracking-[0.06em] text-ink-muted uppercase">
                  <th scope="col" className="px-5 py-2 font-medium">
                    <span className="sr-only">Path</span>
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    <span className="block">Before</span>
                    <span className="font-mono normal-case">{before.revision}</span>
                  </th>
                  <th scope="col" className="bg-[#f6fbf7] px-3 py-2 text-right font-medium">
                    <span className="block">After</span>
                    <span className="font-mono normal-case">{after?.revision ?? '—'}</span>
                  </th>
                  <th scope="col" className="px-5 py-2 text-right font-medium">
                    Change
                  </th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((r) => (
                  <tr key={r.key} className="border-t border-[#f0f0f0]">
                    <th scope="row" className="px-5 py-2.5 font-medium text-ink">
                      {r.label}
                    </th>
                    <td className="px-3 py-2.5 text-right">
                      <MoneyCell cents={before.cohorts[cohort]?.[r.key]} />
                    </td>
                    <td className="bg-[#f6fbf7] px-3 py-2.5 text-right">
                      <MoneyCell cents={after?.cohorts[cohort]?.[r.key]} />
                    </td>
                    <td className="px-5 py-2.5 text-right">
                      <Delta
                        before={before.cohorts[cohort]?.[r.key]}
                        after={after?.cohorts[cohort]?.[r.key]}
                      />
                    </td>
                  </tr>
                ))}
                <tr className="border-t border-[#f0f0f0]">
                  <th scope="row" className="px-5 py-2.5 font-medium text-ink">
                    Check verdict
                  </th>
                  <td className="px-3 py-2.5 text-right">
                    <StatusPill status={before.status} />
                  </td>
                  <td className="bg-[#f6fbf7] px-3 py-2.5 text-right">
                    {after ? <StatusPill status={after.status} /> : <StatusPill status="pending" />}
                  </td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </section>
  )
}
