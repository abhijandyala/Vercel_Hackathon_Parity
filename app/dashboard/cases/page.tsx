import { CasesBrowser } from '@/components/dashboard/CasesBrowser'
import { DashPage } from '@/components/dashboard/DashPage'
import { DOCUMENTED_CASES } from '@/lib/dashboard/cases'

export default function CasesPage() {
  return (
    <DashPage
      lead={`${DOCUMENTED_CASES.length} real cases.`}
      rest="Shoppers and AI saw different things. None are Parity customers."
    >
      <CasesBrowser cases={DOCUMENTED_CASES} />
    </DashPage>
  )
}
