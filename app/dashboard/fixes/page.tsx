import { BeforeAfter } from '@/components/dashboard/BeforeAfter'
import { DashPage } from '@/components/dashboard/DashPage'
import { DecisionBar } from '@/components/dashboard/DecisionBar'
import { LiveGate } from '@/components/dashboard/LiveGate'
import { RepairTimeline } from '@/components/dashboard/RepairTimeline'

export default function Page() {
  return (
    <DashPage
      band="Fixes"
      seed={9}
      lead="Every fix is proven before it ships."
      rest="The Board task, the Factory change, its preview and an independent retest, in one timeline."
    >
      <LiveGate>
        <div className="flex flex-col gap-10">
          <BeforeAfter />
          <RepairTimeline />
          <DecisionBar />
        </div>
      </LiveGate>
    </DashPage>
  )
}
