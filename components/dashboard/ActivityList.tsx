'use client'

import { OWNER_NAME, activity } from '@/lib/dashboard/selectors'
import { formatAt } from '@/lib/dashboard/views'

import { useDashboard } from './DashboardProvider'

const OWNER_STYLE = {
  1: 'bg-[#eef5fc] text-accent',
  2: 'bg-[#eef8f0] text-[#147334]',
  3: 'bg-[#f4effc] text-[#6d4fc2]',
} as const

/** The newest messages on the case, in plain words, with who sent each. */
export function ActivityList({ limit = 6 }: { limit?: number }) {
  const { state } = useDashboard()
  const items = activity(state)
  const shown = items.slice(0, limit)

  return (
    <section
      aria-labelledby="activity"
      className="rounded-[24px] border border-black/[0.06] bg-white shadow-[0_1px_2px_rgba(0,0,0,.03),0_18px_44px_rgba(0,0,0,.07)]"
    >
      <div className="flex items-baseline justify-between gap-2 border-b border-[#ececec] px-5 py-3.5">
        <h3 id="activity" className="text-[15px] font-medium text-ink">
          Activity
        </h3>
        <span className="text-[12px] text-ink-muted">
          {items.length > shown.length
            ? `Newest ${shown.length} of ${items.length}`
            : 'Newest first'}
        </span>
      </div>
      <ol className="divide-y divide-[#f0f0f0]">
        {shown.map((item) => (
          <li key={item.event_id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3">
            <span
              className={`inline-flex w-[72px] justify-center rounded-full px-2 py-0.5 text-[11.5px] font-medium ${OWNER_STYLE[item.owner]}`}
            >
              {OWNER_NAME[item.owner]}
            </span>
            <span className="min-w-0 flex-1 text-[14px] text-ink">{item.text}</span>
            <time dateTime={item.at} className="font-mono text-[11px] text-ink-muted">
              {formatAt(item.at)}
            </time>
          </li>
        ))}
      </ol>
    </section>
  )
}
