import { DashPage } from '@/components/dashboard/DashPage'
import { DiscoveryStatus } from '@/components/dashboard/DiscoveryStatus'

export default function DiscoveryPage() {
  return (
    <DashPage lead="AI agents." rest="How the big AI assistants see your store.">
      <DiscoveryStatus />
    </DashPage>
  )
}
