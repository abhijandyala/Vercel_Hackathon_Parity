import { ArrowUpRight } from 'lucide-react'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'

import { CaseStatusPill, CategoryChip, formatMonth } from '@/components/dashboard/CaseList'
import { DashPage } from '@/components/dashboard/DashPage'
import { Tile } from '@/components/dashboard/ui/Tile'
import { DOCUMENTED_CASES, caseById, type SidePair } from '@/lib/dashboard/cases'
import { formatCents } from '@/lib/design/status'

export function generateStaticParams() {
  return DOCUMENTED_CASES.map((c) => ({ caseId: c.id }))
}

const HEAD = 'px-3 py-2 text-left text-[12px] font-normal text-ink-muted'

/** Before and after as one compact table: a row per moment, a column per surface. */
function Compare({
  surfaces,
  before,
  after,
}: {
  surfaces: SidePair
  before: SidePair
  after?: SidePair
}) {
  const rows: { name: string; values: SidePair; tone: 'before' | 'after' }[] = [
    { name: 'Before', values: before, tone: 'before' },
    ...(after ? [{ name: 'After', values: after, tone: 'after' as const }] : []),
  ]

  return (
    <div className="-mx-3 overflow-x-auto">
      <table aria-label="What each side showed" className="w-full text-[13px]">
        <thead>
          <tr className="border-b border-black/[0.06]">
            <th scope="col" className={`${HEAD} w-[76px]`}>
              <span className="sr-only">When</span>
            </th>
            <th scope="col" className={HEAD}>
              {surfaces.left}
            </th>
            <th scope="col" className={HEAD}>
              {surfaces.right}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const differs = r.tone === 'before' && r.values.left !== r.values.right
            return (
              <tr key={r.name} className="border-b border-black/[0.05] last:border-b-0">
                <th scope="row" className="px-3 py-2.5 text-left font-medium text-ink">
                  {r.name}
                </th>
                <td className="px-3 py-2.5 text-ink">{r.values.left}</td>
                <td
                  className={`px-3 py-2.5 ${differs ? 'bg-accent-soft/60 font-medium text-accent' : 'text-ink'}`}
                >
                  {r.values.right}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {!after && (
        <p className="mx-3 mt-2 rounded-[8px] bg-black/[0.03] px-3 py-2.5 text-[13px] text-ink-muted">
          No fix is documented in the source.
        </p>
      )}
    </div>
  )
}

/** The case id is URL data: read it inside Suspense so the page shell stays shared and instant. */
export default function CasePage({ params }: PageProps<'/dashboard/cases/[caseId]'>) {
  return (
    <Suspense
      fallback={
        <div className="h-[420px] animate-pulse rounded-[10px] bg-white/70" aria-busy="true" />
      }
    >
      <CaseDetail params={params} />
    </Suspense>
  )
}

async function CaseDetail({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = await params
  const c = caseById(caseId)
  if (!c) {
    notFound()
  }

  return (
    <DashPage lead={c.company} rest={c.title}>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Tile
          title="What happened"
          info="The case in plain words, as the linked source describes it. Parity did not check this store."
        >
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <CategoryChip category={c.category} />
              <CaseStatusPill status={c.status} />
              <span className="text-[12px] text-ink-muted tabular-nums">
                Reported {formatMonth(c.reported)}
                {c.resolved && ` · resolved ${formatMonth(c.resolved)}`}
              </span>
            </div>
            <p className="text-[14px] leading-[22px] text-ink-soft">{c.summary}</p>
            {c.gap && (
              <p className="text-[13px] text-ink-soft">
                <span className="rounded-[6px] bg-accent-soft px-1.5 py-0.5 font-mono font-medium text-accent tabular-nums">
                  {formatCents(c.gap.cents)}
                </span>{' '}
                {c.gap.words}, as stated in the source.
              </p>
            )}
          </div>
        </Tile>
        <Tile
          title="Before and after"
          info="What each side showed for the same request, before and after any fix. The value that differs is blue."
        >
          <Compare surfaces={c.surfaces} before={c.before} after={c.after} />
        </Tile>
      </div>

      <Tile
        title="How Parity would catch it"
        info="The check Parity would run for a case like this, and what the source does not establish."
      >
        <div className="flex flex-col gap-3">
          <dl className="grid border-y border-black/[0.06] md:grid-cols-2">
            <div className="flex flex-col gap-1 py-3 md:pr-4">
              <dt className="text-[13px] text-ink-muted">What Parity would check</dt>
              <dd className="text-[14px] leading-[21px] text-ink">{c.parityCheck}</dd>
            </div>
            <div className="flex flex-col gap-1 border-t border-black/[0.06] py-3 md:border-t-0 md:border-l md:pl-4">
              <dt className="text-[13px] text-ink-muted">What the source doesn&apos;t show</dt>
              <dd className="text-[14px] leading-[21px] text-ink">{c.caveat}</dd>
            </div>
          </dl>
          <a
            href={c.source.href}
            target="_blank"
            rel="noreferrer"
            className="flex w-fit items-center gap-1.5 text-[13px] font-medium text-ink-soft hover:text-accent"
          >
            {c.source.label}
            <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
          </a>
        </div>
      </Tile>
    </DashPage>
  )
}
