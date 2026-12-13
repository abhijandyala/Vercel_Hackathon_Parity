'use client'

import { coverage, headline } from '@/lib/dashboard/selectors'

import { useDashboard } from './DashboardProvider'

/** The connected store's state in one sentence, from the live case. */
export function LiveSummary() {
  const { state } = useDashboard()
  const h = headline(state)
  const c = coverage(state)

  return (
    <div className="rounded-[24px] border border-black/[0.06] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,.03),0_18px_44px_rgba(0,0,0,.07)]">
      <p className="text-[22px] leading-[1.3] font-medium tracking-[-0.015em] text-ink">
        {h.lead} <span className="text-[#8a8a8a]">{h.rest}</span>
      </p>
      {c && (
        <p className="mt-3 font-mono text-[12px] text-ink-muted">
          {c.passed} of {c.planned} planned checks passed · {c.failed} failed · {c.blocked} blocked
          · {c.review} need review
        </p>
      )}
    </div>
  )
}
