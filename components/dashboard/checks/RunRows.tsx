'use client'

import { ChevronRight } from 'lucide-react'
import { useId, useState } from 'react'

import type { DemoRun } from '@/lib/dashboard/demoHistory'
import { formatCents } from '@/lib/design/status'

import { when } from './demoStats'
import { ShopperMark, shopperName } from './ShopperMark'

const RESULT: Record<DemoRun['outcome'], string> = {
  match: 'Match',
  mismatch: 'Mismatch',
  blocked: 'Blocked',
}

function gapOf(run: DemoRun): number {
  return run.agent - run.shouldBe || run.website - run.shouldBe
}

/** The amount on the right of a row: the gap when prices differ, else the price paid. */
function Amount({ run }: { run: DemoRun }) {
  if (run.outcome === 'blocked') {
    return <span className="font-mono text-[12px] text-ink-muted">—</span>
  }
  if (run.outcome === 'mismatch') {
    const gap = gapOf(run)
    return (
      <span className="font-mono text-[13px] font-medium text-accent tabular-nums">
        {gap > 0 ? '+' : '−'}
        {formatCents(Math.abs(gap))}
      </span>
    )
  }

  return (
    <span className="font-mono text-[13px] text-ink tabular-nums">{formatCents(run.agent)}</span>
  )
}

function Dot({ outcome }: { outcome: DemoRun['outcome'] }) {
  return (
    <span
      aria-hidden
      className={`h-2 w-2 shrink-0 rounded-full ${
        outcome === 'mismatch' ? 'bg-accent' : outcome === 'blocked' ? 'bg-ink-faint' : 'bg-ink/70'
      }`}
    />
  )
}

/**
 * Individual price checks as compact rows (reference: recent runs). Each row opens to show the
 * three prices side by side, with the one that differs in blue.
 */
export function RunRows({
  runs,
  label,
  columns = false,
  empty = 'No checks on this day.',
}: {
  runs: DemoRun[]
  label: string
  /** Table-like layout with column headers (the full checks list). */
  columns?: boolean
  empty?: string
}) {
  const [open, setOpen] = useState<string | null>(null)
  const id = useId()

  if (runs.length === 0) {
    return (
      <p className="rounded-[8px] bg-black/[0.03] px-3 py-3 text-[13px] text-ink-muted">{empty}</p>
    )
  }

  return (
    <div className="flex flex-col">
      {columns && (
        <div
          aria-hidden
          className="hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_90px_120px_80px_16px] gap-3 border-b border-black/[0.06] px-3 pb-2 text-[12px] text-ink-muted md:grid"
        >
          <span>Product</span>
          <span>Shopper</span>
          <span>Customer group</span>
          <span>Result</span>
          <span>When</span>
          <span className="text-right">Price</span>
          <span />
        </div>
      )}
      <ul aria-label={label} className={`flex flex-col ${columns ? '' : 'gap-1.5'}`}>
        {runs.map((r) => {
          const isOpen = open === r.id
          const panel = `${id}-${r.id}`
          return (
            <li
              key={r.id}
              className={
                columns
                  ? 'border-b border-black/[0.05] last:border-b-0'
                  : 'overflow-hidden rounded-[8px] border border-black/[0.06] bg-white/70'
              }
            >
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panel}
                onClick={() => setOpen(isOpen ? null : r.id)}
                className={`flex w-full items-center gap-3 px-3 py-2 text-left text-[13px] transition-colors hover:bg-black/[0.03] ${
                  columns
                    ? 'md:grid md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_90px_120px_80px_16px]'
                    : ''
                } ${isOpen ? 'bg-black/[0.03]' : ''}`}
              >
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <Dot outcome={r.outcome} />
                  <span className="truncate font-medium text-ink">{r.product}</span>
                </span>
                {columns ? (
                  <>
                    <span className="hidden items-center gap-1.5 text-ink-soft md:flex">
                      <ShopperMark shopper={r.shopper} />
                      {shopperName(r.shopper)}
                    </span>
                    <span className="hidden text-ink-soft md:block">{r.customer}</span>
                    <span
                      className={`hidden md:block ${r.outcome === 'mismatch' ? 'font-medium text-accent' : 'text-ink-soft'}`}
                    >
                      {RESULT[r.outcome]}
                    </span>
                    <span className="hidden text-ink-muted tabular-nums md:block">
                      {when(r.at)}
                    </span>
                  </>
                ) : (
                  <span className="hidden shrink-0 items-center gap-1.5 text-[12px] text-ink-muted sm:flex">
                    <ShopperMark shopper={r.shopper} className="h-3 w-3" />
                    {shopperName(r.shopper)} · {when(r.at)}
                  </span>
                )}
                <span className="shrink-0 text-right">
                  <Amount run={r} />
                </span>
                <ChevronRight
                  aria-hidden
                  className={`h-3.5 w-3.5 shrink-0 text-ink-muted transition-transform ${isOpen ? 'rotate-90' : ''}`}
                />
              </button>
              {isOpen && <RunDetails id={panel} run={r} />}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function RunDetails({ id, run }: { id: string; run: DemoRun }) {
  const prices = [
    { name: 'Should be', cents: run.shouldBe },
    { name: 'Your website', cents: run.website },
    { name: 'AI agent', cents: run.agent },
  ]

  return (
    <div id={id} className="flex flex-col gap-3 border-t border-black/[0.05] bg-white/60 px-3 py-3">
      <p className="text-[13px] text-ink-soft">{run.note}</p>
      <dl className="grid grid-cols-3 gap-2" aria-label={`Prices for ${run.product}`}>
        {prices.map((p) => {
          const off = run.outcome !== 'blocked' && p.cents !== run.shouldBe
          return (
            <div
              key={p.name}
              className={`flex flex-col gap-0.5 rounded-[6px] border px-2.5 py-2 ${
                off ? 'border-accent/40 bg-accent-soft' : 'border-black/[0.06] bg-white'
              }`}
            >
              <dt className={`text-[12px] ${off ? 'font-medium text-accent' : 'text-ink-muted'}`}>
                {p.name}
              </dt>
              <dd
                className={`font-mono text-[15px] tabular-nums ${off ? 'font-medium text-accent' : 'text-ink'}`}
              >
                {run.outcome === 'blocked' && p.name === 'AI agent'
                  ? 'Not reached'
                  : formatCents(p.cents)}
              </dd>
            </div>
          )
        })}
      </dl>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-[12px] sm:grid-cols-4">
        {[
          ['Product', run.product],
          ['Customer group', run.customer],
          ['Shopper', shopperName(run.shopper)],
          ['Took', `${run.durationS}s · ${when(run.at)}`],
        ].map(([k, v]) => (
          <div key={k} className="flex flex-col">
            <dt className="text-ink-muted">{k}</dt>
            <dd className="text-ink">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
