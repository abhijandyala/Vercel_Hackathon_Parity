import { ActivityList } from '@/components/dashboard/ActivityList'
import { CaseList } from '@/components/dashboard/CaseList'
import { DashPage } from '@/components/dashboard/DashPage'
import { ImpactCard } from '@/components/dashboard/ImpactCard'
import { KpiTiles } from '@/components/dashboard/KpiTiles'
import { LiveGate } from '@/components/dashboard/LiveGate'
import { LiveSummary } from '@/components/dashboard/LiveSummary'
import { PriceChart } from '@/components/dashboard/PriceChart'
import { DOCUMENTED_CASES } from '@/lib/dashboard/cases'

function SectionTitle({ children, note }: { children: React.ReactNode; note?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-[13px] font-semibold tracking-[0.14em] text-ink-muted uppercase">
        {children}
      </h2>
      {note && <span className="text-[12px] text-ink-muted">{note}</span>}
    </div>
  )
}

export default function DashboardOverview() {
  return (
    <DashPage
      band="Overview"
      seed={5}
      lead="Do shoppers and AI agents get the same offer from your store?"
      rest="Your live checks appear first. Below them, real public cases show what these checks catch."
    >
      <section aria-labelledby="your-store" className="flex flex-col gap-4">
        <SectionTitle>
          <span id="your-store">Your store</span>
        </SectionTitle>
        <LiveGate>
          <div className="flex flex-col gap-6">
            <LiveSummary />
            <KpiTiles />
            <PriceChart />
            <ActivityList />
          </div>
        </LiveGate>
        <ImpactCard />
      </section>

      <section aria-labelledby="documented" className="flex flex-col gap-4">
        <SectionTitle note="Named for context. Not checked by Parity, and not Parity customers or partners.">
          <span id="documented">Documented cases</span>
        </SectionTitle>
        <CaseList cases={DOCUMENTED_CASES} />
      </section>
    </DashPage>
  )
}
