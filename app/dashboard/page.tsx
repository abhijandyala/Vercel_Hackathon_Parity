import Link from 'next/link'

import { CaseList } from '@/components/dashboard/CaseList'
import { DashPage } from '@/components/dashboard/DashPage'
import { WhenNotLive } from '@/components/dashboard/LiveGate'
import { Overview } from '@/components/dashboard/overview/Overview'
import { DOCUMENTED_CASES } from '@/lib/dashboard/cases'

export default function DashboardOverview() {
  return (
    <DashPage lead="Welcome back." rest="Here's how your offers look to AI agents.">
      <Overview />

      <WhenNotLive>
        <section aria-labelledby="documented" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 id="documented" className="text-[18px] font-medium tracking-[-0.01em] text-ink">
              Documented cases
            </h2>
            <span className="text-[13px] text-ink-muted">
              Public sources, not Parity customers.
            </span>
            <Link
              href="/dashboard/cases"
              className="link-dotted ml-auto text-[13px] text-ink-soft hover:text-accent"
            >
              All {DOCUMENTED_CASES.length} cases
            </Link>
          </div>
          <CaseList cases={DOCUMENTED_CASES.slice(0, 3)} />
        </section>
      </WhenNotLive>
    </DashPage>
  )
}
