import { DashPage } from '@/components/dashboard/DashPage'
import { WorkspaceSummary } from '@/components/dashboard/WorkspaceSummary'

export default function SettingsPage() {
  return (
    <DashPage
      band="Settings"
      seed={21}
      lead="Your connections, setup and account."
      rest="Change what Parity checks, or connect another platform."
    >
      <WorkspaceSummary />
    </DashPage>
  )
}
