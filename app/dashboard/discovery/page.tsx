import { DashPage } from '@/components/dashboard/DashPage'
import { DiscoveryStatus } from '@/components/dashboard/DiscoveryStatus'
import { Readiness } from '@/components/dashboard/discovery/Readiness'

export default function DiscoveryPage() {
  return (
    <DashPage lead="AI agents." rest="How the big AI assistants see your store.">
      <div className="flex flex-col gap-3">
        <Readiness />
        <DiscoveryStatus />
      </div>
    </DashPage>
  )
}
