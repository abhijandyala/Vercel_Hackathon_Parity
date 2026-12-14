import { DashPage } from '@/components/dashboard/DashPage'
import { WorkspaceSummary } from '@/components/dashboard/WorkspaceSummary'

export default function SettingsPage() {
  return (
    <DashPage lead="Settings." rest="Your account, your store and demo data.">
      <WorkspaceSummary />
    </DashPage>
  )
}
