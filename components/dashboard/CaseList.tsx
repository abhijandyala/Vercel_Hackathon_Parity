import { ArrowUpRight } from 'lucide-react'
import Link from 'next/link'

import type { CaseCategory, CaseStatus, DocumentedCase } from '@/lib/dashboard/cases'
import { formatCents } from '@/lib/design/status'

/** The landing page's chart palette, one color per kind of mismatch. */
export const CATEGORY_COLOR: Record<CaseCategory, string> = {
  Price: '#ee8a73',
  Catalog: '#6e9ef0',
  'Cart action': '#b39ae8',
  Shipping: '#e0b04f',
  'AI visibility': '#7fd18a',
}

const STATUS_STYLE: Record<CaseStatus, string> = {
  'Fixed upstream': 'bg-pass-soft text-pass',
  Closed: 'bg-idle-soft text-idle',
  Reported: 'bg-review-soft text-review',
}

export function CategoryChip({ category }: { category: CaseCategory }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#f3f3f3] px-2 py-1 font-mono text-[11px] whitespace-nowrap text-ink-soft">
      <span
        aria-hidden="true"
        className="h-[7px] w-[7px]"
        style={{ backgroundColor: CATEGORY_COLOR[category] }}
      />
      {category}
    </span>
  )
}

export function CaseStatusPill({ status }: { status: CaseStatus }) {
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-[12px] font-medium whitespace-nowrap ${STATUS_STYLE[status]}`}
    >
      {status}
    </span>
  )
}

const month = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
export const formatMonth = (iso: string) => month.format(new Date(`${iso}T00:00:00Z`))

/** Real public cases as cards: who, what diverged, the two surfaces, and the source. */
export function CaseList({ cases }: { cases: readonly DocumentedCase[] }) {
  return (
    <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
      {cases.map((c) => (
        <li
          key={c.id}
          className="group relative flex flex-col gap-4 rounded-[24px] border border-black/[0.06] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,.03),0_18px_44px_rgba(0,0,0,.07)] transition-shadow hover:shadow-[0_1px_2px_rgba(0,0,0,.04),0_24px_56px_rgba(0,0,0,.11)]"
        >
          <div className="flex flex-wrap items-center gap-2">
            <CategoryChip category={c.category} />
            <CaseStatusPill status={c.status} />
            <span className="ml-auto font-mono text-[11px] text-ink-muted">
              {formatMonth(c.reported)}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[13px] font-medium text-ink-muted">{c.company}</span>
            <h3 className="text-[19px] leading-[1.3] font-medium tracking-[-0.015em] text-ink">
              <Link href={`/dashboard/cases/${c.id}`} className="after:absolute after:inset-0">
                {c.title}
              </Link>
            </h3>
          </div>
          <dl className="grid grid-cols-2 overflow-hidden rounded-[14px] border border-line text-[13px]">
            {(['left', 'right'] as const).map((side) => (
              <div
                key={side}
                className={`flex flex-col gap-1 p-3 ${side === 'right' ? 'border-l border-line bg-[#fbfbfb]' : ''}`}
              >
                <dt className="text-[11px] text-ink-muted">{c.surfaces[side]}</dt>
                <dd className="font-medium text-ink">{c.before[side]}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-auto flex items-center gap-2 text-[12px] text-ink-muted">
            {c.gap && (
              <span className="rounded-[6px] bg-fail-soft px-2 py-1 font-mono font-medium text-fail">
                {formatCents(c.gap.cents)} {c.gap.words}
              </span>
            )}
            <span className="ml-auto flex items-center gap-1 text-ink-soft group-hover:text-accent">
              Open case <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
            </span>
          </div>
        </li>
      ))}
    </ul>
  )
}
