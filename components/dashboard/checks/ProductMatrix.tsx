'use client'

import { DEMO_RUNS, type DemoRun, SHOPPERS, type Shopper } from '@/lib/dashboard/demoHistory'
import { formatCents } from '@/lib/design/status'

import { Tile } from '../ui/Tile'

import { ShopperMark, shopperName } from './ShopperMark'

export type Cell = { product: string; shopper: Shopper }

/** The products the sample checks covered, in the order they first appear. */
const PRODUCTS = [...new Set(DEMO_RUNS.map((r) => r.product))]

function gapOf(run: DemoRun): number {
  return run.shopper === 'Website' ? run.website - run.shouldBe : run.agent - run.shouldBe
}

function signed(cents: number): string {
  return `${cents > 0 ? '+' : '−'}${formatCents(Math.abs(cents))}`
}

type Summary =
  | { kind: 'none' }
  | { kind: 'match' | 'blocked'; runs: number }
  | { kind: 'mismatch'; runs: number; off: number; gap: number; fixed: boolean }

function summarize(product: string, shopper: Shopper): Summary {
  const runs = DEMO_RUNS.filter((r) => r.product === product && r.shopper === shopper)
  if (runs.length === 0) {
    return { kind: 'none' }
  }
  const off = runs.filter((r) => r.outcome === 'mismatch')
  if (off.length > 0) {
    const gap = off.map(gapOf).reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0)
    return {
      kind: 'mismatch',
      runs: runs.length,
      off: off.length,
      gap,
      fixed: runs[0]!.outcome === 'match',
    }
  }

  return { kind: runs[0]!.outcome === 'blocked' ? 'blocked' : 'match', runs: runs.length }
}

function describe(product: string, shopper: Shopper, s: Summary): string {
  const who = shopperName(shopper)
  const checks = (n: number) => `${n} check${n === 1 ? '' : 's'}`
  switch (s.kind) {
    case 'none':
      return `${product} · ${who}: not tested`
    case 'match':
      return `${product} · ${who}: right price on ${checks(s.runs)}`
    case 'blocked':
      return `${product} · ${who}: stopped before checkout`
    case 'mismatch':
      return `${product} · ${who}: ${s.off} of ${checks(s.runs)} differed, up to ${signed(s.gap)}${
        s.fixed ? '; the newest check matched' : ''
      }`
  }
}

const CELL =
  'flex h-8 w-full min-w-[64px] items-center justify-center rounded-[6px] text-[12px] font-medium tabular-nums transition-shadow'

/**
 * Which product, which shopper, how much (demo store only): every product the sample checks
 * covered against your website and each AI agent. Click a square to filter the checks below.
 */
export function ProductMatrix({
  selected,
  onSelect,
}: {
  selected?: Cell
  onSelect: (cell: Cell | undefined) => void
}) {
  return (
    <Tile
      title="Products × shoppers"
      info="Each square is one product bought by one shopper. Blue means a price differed, with the largest gap. Click a square to see those checks below."
    >
      <div className="-mx-1 overflow-x-auto px-1">
        <table aria-label="Products by shopper" className="w-full border-separate border-spacing-1">
          <thead>
            <tr>
              <th scope="col" className="text-left text-[12px] font-normal text-ink-muted">
                Product
              </th>
              {SHOPPERS.map((s) => (
                <th key={s} scope="col" className="text-[12px] font-normal text-ink-muted">
                  <span className="flex items-center justify-center gap-1.5">
                    <ShopperMark shopper={s} className="h-3 w-3" />
                    {s}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PRODUCTS.map((product) => (
              <tr key={product}>
                <th
                  scope="row"
                  className="pr-3 text-left text-[13px] font-normal whitespace-nowrap text-ink"
                >
                  {product}
                </th>
                {SHOPPERS.map((shopper) => {
                  const s = summarize(product, shopper)
                  const text = describe(product, shopper, s)
                  if (s.kind === 'none') {
                    return (
                      <td key={shopper} title={text}>
                        <span className={`${CELL} text-ink-faint`}>
                          <span aria-hidden>—</span>
                          <span className="sr-only">{text}</span>
                        </span>
                      </td>
                    )
                  }
                  const on = selected?.product === product && selected.shopper === shopper
                  const look =
                    s.kind === 'mismatch'
                      ? s.fixed
                        ? 'bg-accent-soft text-accent'
                        : 'bg-accent text-white'
                      : s.kind === 'blocked'
                        ? 'bg-black/[0.07] text-ink-muted'
                        : 'bg-[#e9f5ee] text-[#2f7a4f]'
                  return (
                    <td key={shopper}>
                      <button
                        type="button"
                        title={text}
                        aria-label={text}
                        aria-pressed={on}
                        onClick={() => onSelect(on ? undefined : { product, shopper })}
                        className={`${CELL} ${look} ${on ? 'ring-2 ring-ink ring-offset-1' : 'hover:ring-1 hover:ring-black/20'}`}
                      >
                        {s.kind === 'mismatch'
                          ? signed(s.gap)
                          : s.kind === 'blocked'
                            ? 'Blocked'
                            : 'Match'}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[12px] text-ink-muted">
        Light blue: the price differed before, and the newest check matched.
      </p>
    </Tile>
  )
}
