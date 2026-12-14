'use client'

import { X } from 'lucide-react'
import { useState } from 'react'

import { DEMO_RUNS, SHOPPERS, type Shopper } from '@/lib/dashboard/demoHistory'

import { Tile } from '../ui/Tile'

import { shortDate } from './demoStats'
import type { Cell } from './ProductMatrix'
import { RunRows } from './RunRows'
import { ShopperMark, shopperName } from './ShopperMark'

type Filter = 'all' | 'mismatches' | Shopper

/**
 * Every recorded sample check as a list with filters (demo store only). `day` (YYYY-MM-DD), set
 * by clicking a bar in the chart above, narrows the list to that day; `cell`, set by clicking a
 * square in the products × shoppers grid, narrows it to one product and shopper.
 */
export function AllChecks({
  day,
  onClearDay,
  cell,
  onClearCell,
}: {
  day?: string
  onClearDay?: () => void
  cell?: Cell
  onClearCell?: () => void
}) {
  const [filter, setFilter] = useState<Filter>('all')
  const pool = DEMO_RUNS.filter(
    (r) =>
      (!day || r.at.slice(0, 10) === day) &&
      (!cell || (r.product === cell.product && r.shopper === cell.shopper)),
  )
  const runs = pool.filter((r) =>
    filter === 'all'
      ? true
      : filter === 'mismatches'
        ? r.outcome === 'mismatch'
        : r.shopper === filter,
  )
  const chips: { id: Filter; name: string; count: number }[] = [
    { id: 'all', name: 'All', count: pool.length },
    {
      id: 'mismatches',
      name: 'Mismatches',
      count: pool.filter((r) => r.outcome === 'mismatch').length,
    },
    ...SHOPPERS.map((s) => ({
      id: s as Filter,
      name: shopperName(s),
      count: pool.filter((r) => r.shopper === s).length,
    })),
  ]

  return (
    <Tile
      title="All checks"
      info="Each row is one price check: who shopped, for which customer group, and whether the price matched. Open a row to compare the three prices."
    >
      <div className="flex flex-col gap-3">
        <div role="group" aria-label="Filter checks" className="flex flex-wrap gap-1.5">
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
                {c.id !== 'all' && c.id !== 'mismatches' && (
                  <ShopperMark shopper={c.id} className="h-3 w-3" inverted={on} />
                )}
                {c.name}
                <span className={on ? 'text-white/70' : 'text-ink-muted'}>{c.count}</span>
              </button>
            )
          })}
          {cell && onClearCell && (
            <button
              type="button"
              onClick={onClearCell}
              className="ml-auto flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-[12px] font-medium text-white hover:bg-ink-soft"
            >
              <span className="sr-only">Show every product and shopper, not only</span>
              {cell.product} · {shopperName(cell.shopper)} · Clear
              <X aria-hidden className="h-3 w-3" />
            </button>
          )}
          {day && onClearDay && (
            <button
              type="button"
              onClick={onClearDay}
              className="ml-auto flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-[12px] font-medium text-white hover:bg-ink-soft"
            >
              <span className="sr-only">Show every day, not only</span>
              {shortDate(day)} · Clear
              <X aria-hidden className="h-3 w-3" />
            </button>
          )}
        </div>
        <RunRows
          columns
          runs={runs}
          label="Every sample check"
          empty={
            day || cell
              ? 'No sample checks recorded in detail for this selection.'
              : 'No checks match this filter.'
          }
        />
      </div>
    </Tile>
  )
}
