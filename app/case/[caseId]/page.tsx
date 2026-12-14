import { notFound } from 'next/navigation'

import { CaseSummary } from '@/components/case/CaseSummary'
import { LUMA_01_CASE_ID } from '@/fixtures/luma-01'

/** Phase 0 knows one case, the LUMA-01 sample. */
export function generateStaticParams() {
  return [{ caseId: LUMA_01_CASE_ID }]
}

export default async function CasePage({ params }: PageProps<'/case/[caseId]'>) {
  const { caseId } = await params
  if (caseId !== LUMA_01_CASE_ID) {
    notFound()
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-10">
      <CaseSummary caseId={caseId} />
    </main>
  )
}
