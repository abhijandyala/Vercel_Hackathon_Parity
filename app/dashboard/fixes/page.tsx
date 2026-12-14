import { ChevronDown, Eye, RotateCcw, Search, Wrench } from 'lucide-react'

import { BeforeAfter } from '@/components/dashboard/BeforeAfter'
import { DashPage } from '@/components/dashboard/DashPage'
import { RelatedCases } from '@/components/dashboard/Explainer'
import { LiveGate, WhenNotLive } from '@/components/dashboard/LiveGate'
import { RepairTimeline } from '@/components/dashboard/RepairTimeline'
import { StepTiles } from '@/components/dashboard/checks/StepTiles'
import { FixHero } from '@/components/dashboard/fixes/FixHero'
import { FixHistory } from '@/components/dashboard/fixes/FixHistory'
import { FixNeedsYou } from '@/components/dashboard/fixes/FixNeedsYou'
import { FixProgress } from '@/components/dashboard/fixes/FixProgress'

const STEPS = [
  { name: 'Problem found', body: 'A check finds a price that differs.', icon: Search },
  { name: 'Fix proposed', body: 'Never applied to your live store.', icon: Wrench },
  { name: 'Tested on a copy', body: 'The fix runs on a copy of your store.', icon: Eye },
  { name: 'Checked again', body: 'Same check. Then you decide.', icon: RotateCcw },
]

export default function Page() {
  return (
    <DashPage lead="Is the fix safe?" rest="Nothing ships until you say so.">
      <LiveGate>
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <FixHero />
            <div className="flex flex-col gap-3">
              <FixNeedsYou />
              <FixProgress />
            </div>
          </div>
          <BeforeAfter />
          <FixHistory />
          <details className="group rounded-[10px] border border-white/80 bg-white/80 shadow-[0_1px_2px_rgba(0,0,0,.03),0_16px_40px_rgba(30,60,120,.08)] backdrop-blur-xl">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 text-[13.5px] font-medium text-ink [&::-webkit-details-marker]:hidden">
              Show this fix, step by step
              <ChevronDown
                aria-hidden
                className="h-4 w-4 text-ink-muted transition-transform group-open:rotate-180"
              />
            </summary>
            <div className="border-t border-black/[0.06] p-5">
              <RepairTimeline />
            </div>
          </details>
        </div>
      </LiveGate>
      <WhenNotLive>
        <StepTiles title="How a fix ships" steps={STEPS} />
        <RelatedCases title="Documented fixes" ids={['vercel-shop-552', 'vercel-shop-621']} />
      </WhenNotLive>
    </DashPage>
  )
}
