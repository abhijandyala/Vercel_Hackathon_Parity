'use client'

import { ChevronDown } from 'lucide-react'
import { useState } from 'react'

import { ChecksTable } from '@/components/dashboard/ChecksTable'
import { useDashboard } from '@/components/dashboard/DashboardProvider'

import { DemoHistory } from './DemoHistory'
import { GapAnswer } from './GapAnswer'
import { GroupTable } from './GroupTable'
import { PriceOverTime } from './PriceOverTime'
import { type Cell, ProductMatrix } from './ProductMatrix'

/**
 * Checks, in detail: the answer (is any price off right now?) beside the newest check per customer
 * group, then (demo store only) which product and which shopper saw a different price, 30 days of
 * sample checks and every check, then the live case over time and line by line. Without the demo
 * store only live-case data is shown.
 */
export function ChecksView() {
  const { demo } = useDashboard()
  const [cell, setCell] = useState<Cell | undefined>()

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <GapAnswer />
        <GroupTable />
      </div>
      {demo && (
        <>
          <ProductMatrix selected={cell} onSelect={setCell} />
          <DemoHistory cell={cell} onClearCell={() => setCell(undefined)} />
        </>
      )}
      <PriceOverTime />
      <details className="group rounded-[10px] border border-white/80 bg-white/80 shadow-[0_1px_2px_rgba(0,0,0,.03),0_16px_40px_rgba(30,60,120,.08)] backdrop-blur-xl">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 text-[15px] font-medium tracking-[-0.01em] text-ink [&::-webkit-details-marker]:hidden">
          <span className="flex flex-col gap-0.5">
            <span>Show line-by-line</span>
            <span className="text-[12px] font-normal tracking-normal text-ink-muted">
              Every check and customer group, price line by price line.
            </span>
          </span>
          <ChevronDown
            aria-hidden
            className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="border-t border-black/[0.06] p-4 sm:p-5">
          <ChecksTable />
        </div>
      </details>
    </div>
  )
}
