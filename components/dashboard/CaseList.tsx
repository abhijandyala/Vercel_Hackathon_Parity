import { ChevronRight } from 'lucide-react'
import Link from 'next/link'

import type { CaseCategory, CaseStatus, DocumentedCase } from '@/lib/dashboard/cases'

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
    <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-2 py-0.5 text-[12px] font-medium whitespace-nowrap text-ink-soft shadow-[0_1px_3px_rgba(0,0,0,.06)]">
      <span
        aria-hidden="true"
        className="h-2 w-2 rounded-full"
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

const isAmount = (v: string) => /^[−-]?\$\d/.test(v)

/** What the two sides showed, small: left ≠ right, with the surface names on hover. */
function Sides({ c }: { c: DocumentedCase }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-[12px]">
      <span
        title={c.surfaces.left}
        className={`min-w-0 truncate text-ink-soft ${isAmount(c.before.left) ? 'font-mono tabular-nums' : ''}`}
      >
        <span className="sr-only">{c.surfaces.left}: </span>
        {c.before.left}
      </span>
      <span aria-hidden="true" className="shrink-0 text-ink-muted">
        ≠
      </span>
      <span
        title={c.surfaces.right}
        className={`min-w-0 truncate text-ink ${isAmount(c.before.right) ? 'font-mono tabular-nums' : ''}`}
      >
        <span className="sr-only">; {c.surfaces.right}: </span>
        {c.before.right}
      </span>
    </span>
  )
}

const GRID =
  'md:grid md:grid-cols-[112px_minmax(0,1.5fr)_minmax(0,1.2fr)_72px_14px] lg:grid-cols-[112px_minmax(0,1.5fr)_minmax(0,1.2fr)_104px_72px_14px]'

/**
 * Documented cases as compact rows (reference: the overview's recent checks): kind, title,
 * company, what each side showed, when, and a chevron into the case. `columns` adds headers.
 */
export function CaseRows({
  cases,
  columns = false,
  label = 'Documented cases',
}: {
  cases: readonly DocumentedCase[]
  columns?: boolean
  label?: string
}) {
  return (
    <div className="flex flex-col">
      {columns && (
        <div
          aria-hidden="true"
          className={`hidden gap-3 border-b border-black/[0.06] px-3 pb-2 text-[12px] text-ink-muted ${GRID}`}
        >
          <span>Kind</span>
          <span>Case</span>
          <span>What each side showed</span>
          <span className="hidden lg:block">Status</span>
          <span className="text-right">Reported</span>
          <span />
        </div>
      )}
      <ul aria-label={label} className="flex flex-col">
        {cases.map((c) => (
          <li key={c.id} className="border-b border-black/[0.05] last:border-b-0">
            <Link
              href={`/dashboard/cases/${c.id}`}
              className={`flex flex-col gap-1.5 rounded-[6px] px-3 py-2.5 transition-colors hover:bg-black/[0.03] md:items-center md:gap-3 ${GRID}`}
            >
              <span className="flex items-center justify-between gap-3 md:block">
                <CategoryChip category={c.category} />
                <span className="text-[12px] text-ink-muted tabular-nums md:hidden">
                  {formatMonth(c.reported)}
                </span>
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[14px] font-medium text-ink">{c.title}</span>
                <span className="truncate text-[12px] text-ink-muted">{c.company}</span>
              </span>
              <Sides c={c} />
              <span className="hidden lg:block">
                <CaseStatusPill status={c.status} />
              </span>
              <span className="hidden text-right text-[12px] text-ink-muted tabular-nums md:block">
                {formatMonth(c.reported)}
              </span>
              <ChevronRight
                aria-hidden="true"
                className="hidden h-3.5 w-3.5 text-ink-muted md:block"
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** A few real public cases as one compact card of rows. */
export function CaseList({ cases }: { cases: readonly DocumentedCase[] }) {
  return (
    <div className="rounded-[10px] border border-white/80 bg-white/80 p-2 shadow-[0_1px_2px_rgba(0,0,0,.03),0_16px_40px_rgba(30,60,120,.08)] backdrop-blur-xl">
      <CaseRows cases={cases} />
    </div>
  )
}
