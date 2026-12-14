import { Bot, Globe, Scale, Tag } from 'lucide-react'

import { DashPage } from '@/components/dashboard/DashPage'
import { RelatedCases } from '@/components/dashboard/Explainer'
import { LiveGate, WhenNotLive } from '@/components/dashboard/LiveGate'
import { ChecksView } from '@/components/dashboard/checks/ChecksView'
import { StepTiles } from '@/components/dashboard/checks/StepTiles'

const STEPS = [
  { name: 'Your website', body: 'We shop your store like a customer.', icon: Globe },
  { name: 'AI agent', body: 'Same cart, through an AI shopping assistant.', icon: Bot },
  { name: 'Should be', body: 'What your offers say they pay.', icon: Tag },
  { name: 'Verdict', body: 'Pass or fail, with the gap in dollars.', icon: Scale },
]

export default function Page() {
  return (
    <DashPage lead="Same price for everyone?" rest="Your website and AI agents, side by side.">
      <LiveGate>
        <ChecksView />
      </LiveGate>
      <WhenNotLive>
        <StepTiles title="How a check works" steps={STEPS} />
        <RelatedCases
          title="What checks catch"
          ids={['best-buy-mixer', 'vercel-shop-552', 'saleor-10928']}
        />
      </WhenNotLive>
    </DashPage>
  )
}
