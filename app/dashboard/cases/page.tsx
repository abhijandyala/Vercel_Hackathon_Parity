import { CaseList } from '@/components/dashboard/CaseList'
import { DashPage } from '@/components/dashboard/DashPage'
import { DOCUMENTED_CASES } from '@/lib/dashboard/cases'

export default function CasesPage() {
  return (
    <DashPage
      band="Documented cases"
      seed={9}
      lead={`${DOCUMENTED_CASES.length} real cases where shoppers and AI agents got different answers.`}
      rest="Each one is from a public source and links to it. None were checked by Parity, and none of these companies are Parity customers."
    >
      <CaseList cases={DOCUMENTED_CASES} />
    </DashPage>
  )
}
