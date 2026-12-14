'use client'

import { useState } from 'react'

import { casesByCategory, type CaseCategory, type DocumentedCase } from '@/lib/dashboard/cases'

import { CATEGORY_COLOR, CaseRows, formatMonth } from './CaseList'
import { KpiStrip } from './overview/KpiStrip'
import { Tile } from './ui/Tile'

type Filter = 'all' | CaseCategory

/** "Best Buy · KitchenAid" → "Best Buy": the company a source is about. */
const companyOf = (c: DocumentedCase) => c.company.split(' · ')[0]!

/**
 * Every documented case in one panel (reference: the overview's price checks): a KPI strip, a
 * row of category filters with counts, then one compact row per case linking to its page.
 */
export function CasesBrowser({ cases }: { cases: readonly DocumentedCase[] }) {
  const [filter, setFilter] = useState<Filter>('all')
  const shown = filter === 'all' ? cases : cases.filter((c) => c.category === filter)
  const groups = casesByCategory(cases)
  const latest = [...cases].sort((a, b) => b.reported.localeCompare(a.reported))[0]
  const chips: { id: Filter; name: string; count: number }[] = [
    { id: 'all', name: 'All', count: cases.length },
    ...groups.map((g) => ({ id: g.category as Filter, name: g.category, count: g.count })),
  ]

  return (
    <Tile
      title="All cases"
      info="Real, public examples where a shopper and an AI saw different things. Open a case for both sides, any fix, and the source."
    >
      <div className="flex flex-col gap-4">
        <KpiStrip
          label="Case numbers"
          items={[
            {
              label: 'Cases',
              value: cases.length,
              note: 'Public sources',
              info: 'Documented cases from public sources. None were checked by Parity.',
            },
            {
              label: 'Categories',
              value: groups.length,
              note: 'Kinds of mismatch',
              info: 'What differed: a price, the products shown, a cart action, shipping or AI visibility.',
            },
            {
              label: 'Companies',
              value: new Set(cases.map(companyOf)).size,
              note: 'Not Parity customers',
              info: 'Companies or projects named in the sources. None are Parity customers or partners.',
            },
            {
              label: 'Latest',
              value: latest ? formatMonth(latest.reported) : '—',
              note: latest ? companyOf(latest) : undefined,
              info: 'When the newest case was observed or reported.',
            },
          ]}
        />

        <div role="group" aria-label="Filter cases" className="flex flex-wrap gap-1.5">
          {chips.map((c) => {
            const on = filter === c.id
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => setFilter(c.id)}
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors ${
                  on
                    ? 'border-ink bg-ink text-white'
                    : 'border-black/[0.08] bg-white text-ink-soft hover:text-ink'
                }`}
              >
                {c.id !== 'all' && (
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: CATEGORY_COLOR[c.id] }}
                  />
                )}
                {c.name}
                <span className={on ? 'text-white/70' : 'text-ink-muted'}>{c.count}</span>
              </button>
            )
          })}
        </div>

        <CaseRows columns cases={shown} label="Documented cases" />
      </div>
    </Tile>
  )
}
