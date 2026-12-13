import { ArrowUpRight } from 'lucide-react'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'

import { CaseStatusPill, CategoryChip, formatMonth } from '@/components/dashboard/CaseList'
import { DashPage } from '@/components/dashboard/DashPage'
import { DOCUMENTED_CASES, caseById, type SidePair } from '@/lib/dashboard/cases'
import { formatCents } from '@/lib/design/status'

export function generateStaticParams() {
  return DOCUMENTED_CASES.map((c) => ({ caseId: c.id }))
}

function Pair({
  label,
  surfaces,
  values,
  tone,
}: {
  label: string
  surfaces: SidePair
  values: SidePair
  tone: 'before' | 'after'
}) {
  const matched = values.left === values.right

  return (
    <div className="flex flex-col gap-3">
      <span className="font-mono text-[11px] font-medium tracking-[0.14em] text-ink-muted uppercase">
        {label}
      </span>
      <div className="grid grid-cols-2 overflow-hidden rounded-[18px] border border-black/[0.06] bg-white shadow-[0_1px_2px_rgba(0,0,0,.03),0_18px_44px_rgba(0,0,0,.07)]">
        {(['left', 'right'] as const).map((side) => (
          <div
            key={side}
            className={`flex flex-col gap-2 p-5 ${side === 'right' ? 'border-l border-line' : ''} ${
              side === 'right' && tone === 'before' && !matched ? 'bg-fail-soft/50' : ''
            } ${tone === 'after' ? 'bg-pass-soft/40' : ''}`}
          >
            <span className="text-[12px] text-ink-muted">{surfaces[side]}</span>
            <span className="text-[20px] leading-[1.25] font-medium tracking-[-0.015em] text-ink">
              {values[side]}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** The case id is URL data: read it inside Suspense so the page shell stays shared and instant. */
export default function CasePage({ params }: PageProps<'/dashboard/cases/[caseId]'>) {
  return (
    <Suspense
      fallback={
        <div className="h-[420px] animate-pulse rounded-[24px] bg-white/70" aria-busy="true" />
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
    <DashPage
      band={c.company}
      seed={13}
      lead={c.title + '.'}
      rest={`${c.surfaces.left} vs ${c.surfaces.right}.`}
    >
      <p className="-mt-4 max-w-[760px] text-[17px] leading-[26px] text-ink-soft">{c.summary}</p>
      <div className="flex flex-wrap items-center gap-2">
        <CategoryChip category={c.category} />
        <CaseStatusPill status={c.status} />
        <span className="font-mono text-[11px] text-ink-muted">
          Reported {formatMonth(c.reported)}
          {c.resolved && ` · resolved ${formatMonth(c.resolved)}`}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Pair label="Before" surfaces={c.surfaces} values={c.before} tone="before" />
        {c.after ? (
          <Pair label="After the fix" surfaces={c.surfaces} values={c.after} tone="after" />
        ) : (
          <div className="flex flex-col gap-3">
            <span className="font-mono text-[11px] font-medium tracking-[0.14em] text-ink-muted uppercase">
              After
            </span>
            <div className="flex flex-1 items-center rounded-[18px] border border-dashed border-[#cfcfcf] bg-white/70 p-5 text-[14px] text-ink-muted">
              No fix is documented in the source.
            </div>
          </div>
        )}
      </div>

      {c.gap && (
        <p className="text-[15px] text-ink-soft">
          <span className="rounded-[6px] bg-fail-soft px-2 py-1 font-mono font-medium text-fail">
            {formatCents(c.gap.cents)}
          </span>{' '}
          {c.gap.words}, as stated in the source.
        </p>
      )}

      <dl className="grid gap-px overflow-hidden rounded-[18px] border border-black/[0.06] bg-[#e1e1e1] md:grid-cols-2">
        <div className="flex flex-col gap-1.5 bg-white p-5">
          <dt className="text-[12px] font-semibold tracking-[0.1em] text-ink-muted uppercase">
            What Parity would check
          </dt>
          <dd className="text-[15px] leading-[22px] text-ink">{c.parityCheck}</dd>
        </div>
        <div className="flex flex-col gap-1.5 bg-white p-5">
          <dt className="text-[12px] font-semibold tracking-[0.1em] text-ink-muted uppercase">
            What the source does not show
          </dt>
          <dd className="text-[15px] leading-[22px] text-ink">{c.caveat}</dd>
        </div>
      </dl>

      <a
        href={c.source.href}
        target="_blank"
        rel="noreferrer"
        className="pill pill-sm pill-secondary w-max"
      >
        {c.source.label}
        <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
      </a>
    </DashPage>
  )
}
