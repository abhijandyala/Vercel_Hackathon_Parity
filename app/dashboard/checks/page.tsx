import { ChecksTable } from '@/components/dashboard/ChecksTable'
import { DashPage } from '@/components/dashboard/DashPage'
import { LiveGate } from '@/components/dashboard/LiveGate'

export default function Page() {
  return (
    <DashPage
      band="Checks"
      seed={5}
      lead="One customer, two ways in."
      rest="Your website and an AI agent take the same shopping task, step by step, until the first difference."
    >
      <LiveGate>
        <ChecksTable />
      </LiveGate>
    </DashPage>
  )
}
