import { DashPage } from '@/components/dashboard/DashPage'
import { DiscoveryStatus } from '@/components/dashboard/DiscoveryStatus'

export default function DiscoveryPage() {
  return (
    <DashPage
      band="AI visibility"
      seed={17}
      lead="Can an AI agent find your product and describe it correctly?"
      rest="Checked separately from price: a price can pass while the agent still can't find your store."
    >
      <DiscoveryStatus />
    </DashPage>
  )
}
