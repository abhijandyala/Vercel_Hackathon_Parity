'use client'

import { BarChart3, TriangleAlert, X } from 'lucide-react'
import { useState } from 'react'

import { DEMO_DAYS, DEMO_RUNS, SHOPPERS } from '@/lib/dashboard/demoHistory'

import { demoTotals, gapWindow, longDate, shortDate } from '../checks/demoStats'
import { RunRows } from '../checks/RunRows'
import { ShopperMark, shopperName } from '../checks/ShopperMark'
import { BarChart, BLUES } from '../ui/BarChart'
import { InfoTip } from '../ui/InfoTip'
import { Tile } from '../ui/Tile'

import { KpiStrip } from './KpiStrip'

type Tab = 'shopper' | 'mismatches'

const TABS: { id: Tab; name: string; icon: typeof BarChart3 }[] = [
  { id: 'shopper', name: 'By shopper', icon: BarChart3 },
  { id: 'mismatches', name: 'Mismatches', icon: TriangleAlert },
]

/** The 30-day KPI strip for the demo store (sample data only). */
export function DemoKpis({ label = 'Last 30 days' }: { label?: string }) {
  const t = demoTotals()

  return (
    <KpiStrip
      label={label}
      items={[
        {
          label: 'Checks run',
          value: t.checks.toLocaleString('en-US'),
          note: 'Last 30 days',
          info: 'How many times Parity shopped your store, on your website and through AI agents.',
        },
        {
          label: 'Mismatches',
          value: t.mismatches,
          note: 'Price differed',
          info: 'Checks where a shopper was quoted a different price than your offers say.',
          accent: t.mismatches > 0,
        },
        {
          label: 'Match rate',
          value: `${t.matchRate.toFixed(1)}%`,
          note: 'Right price',
          info: 'The share of checks where every shopper got the right price.',
        },
        {
          label: 'Avg check time',
          value: `${t.avgS}s`,
          note: 'Cart to checkout',
          info: 'How long one check takes, from adding to cart to reading the checkout price.',
        },
      ]}
    />
  )
}

/**
 * One panel for the last 30 days of price checks (reference: tabs, a KPI strip, a stacked bar
 * chart, a breakdown on the right and recent runs underneath). Clicking a day filters the
 * breakdown and the recent checks to that day. Demo store only.
 */
export function PriceChecksPanel() {
  const [tab, setTab] = useState<Tab>('shopper')
  const [day, setDay] = useState<number | null>(null)
  const totals = demoTotals()
  const gap = gapWindow()
  const labels = DEMO_DAYS.map((d) => shortDate(d.date))
  const long = DEMO_DAYS.map((d) => longDate(d.date))
  const picked = day === null ? undefined : DEMO_DAYS[day]
  const counts = SHOPPERS.map((s) => ({
    shopper: s,
    n: picked ? picked.checks[s] : totals.byShopper[s],
  }))
  const max = Math.max(...counts.map((c) => c.n), 1)
  const runs = picked
    ? DEMO_RUNS.filter((r) => r.at.slice(0, 10) === picked.date)
    : DEMO_RUNS.slice(0, 5)

  return (
    <Tile
      title="Price checks"
      info="Every time Parity shopped your store, split by who shopped: your website or an AI agent. Hover a bar for the numbers, click it to see that day's checks."
      href="/dashboard/checks"
      hrefLabel="All checks"
    >
      <div className="flex flex-col gap-4">
        <div
          role="tablist"
          aria-label="Price checks view"
          className="-mx-5 flex border-b border-black/[0.06] px-5"
        >
          {TABS.map((t) => {
            const on = tab === t.id
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setTab(t.id)}
                className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-[13px] font-medium transition-colors ${
                  on
                    ? 'border-ink text-ink'
                    : 'border-transparent text-ink-muted hover:text-ink-soft'
                }`}
              >
                <t.icon aria-hidden className="h-3.5 w-3.5" />
                {t.name}
              </button>
            )
          })}
        </div>

        <DemoKpis />

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_240px]">
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex items-center justify-between gap-3 text-[12px] text-ink-muted">
              <span>{tab === 'shopper' ? 'Checks per day, by shopper' : 'Mismatches per day'}</span>
              {picked && (
                <button
                  type="button"
                  onClick={() => setDay(null)}
                  className="flex items-center gap-1 rounded-full bg-ink px-2.5 py-0.5 text-[12px] font-medium text-white hover:bg-ink-soft"
                >
                  <span className="sr-only">Clear the selected day,</span>
                  {shortDate(picked.date)} · Clear
                  <X aria-hidden className="h-3 w-3" />
                </button>
              )}
            </div>
            {tab === 'shopper' ? (
              <BarChart
                label="Price checks per day over the last 30 days, by shopper"
                labels={labels}
                long={long}
                unit="checks"
                series={SHOPPERS.map((s) => ({
                  name: shopperName(s),
                  values: DEMO_DAYS.map((d) => d.checks[s]),
                }))}
                extra={[
                  { name: 'Mismatches', values: DEMO_DAYS.map((d) => d.mismatches), accent: true },
                ]}
                selected={day}
                onSelect={setDay}
              />
            ) : (
              <BarChart
                label="Checks with a different price per day over the last 30 days"
                labels={labels}
                long={long}
                unit="mismatches"
                series={[
                  {
                    name: 'Mismatches',
                    values: DEMO_DAYS.map((d) => d.mismatches),
                    color: '#0879cf',
                  },
                ]}
                band={{ ...gap, label: 'Gap open · fixed Dec 12' }}
                selected={day}
                onSelect={setDay}
              />
            )}

            <div className="flex flex-col gap-2">
              <h3 className="flex items-center gap-1.5 text-[12px] text-ink-muted">
                {picked ? `Checks on ${longDate(picked.date)}` : 'Recent checks'}
                <InfoTip text="Individual price checks. Open one to see the three prices side by side; the one that differs is blue." />
              </h3>
              <RunRows
                runs={runs}
                label={picked ? `Checks on ${longDate(picked.date)}` : 'Recent checks'}
                empty="No sample checks recorded in detail on this day."
              />
            </div>
          </div>

          <aside
            aria-labelledby="by-shopper"
            className="flex flex-col gap-3 border-black/[0.06] lg:border-l lg:pl-5"
          >
            <h3 id="by-shopper" className="flex items-center gap-1.5 text-[12px] text-ink-muted">
              Checks by shopper{picked ? ` · ${shortDate(picked.date)}` : ' · 30 days'}
              <InfoTip text="Who shopped your store: your website as a normal customer, or an AI assistant buying for someone." />
            </h3>
            <ul className="flex flex-col gap-3">
              {counts.map((c, i) => (
                <li key={c.shopper} className="flex flex-col gap-1.5">
                  <span className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="flex items-center gap-2 text-ink">
                      <ShopperMark shopper={c.shopper} />
                      {shopperName(c.shopper)}
                    </span>
                    <span className="font-mono text-[12px] text-ink-soft tabular-nums">
                      {c.n.toLocaleString('en-US')}
                    </span>
                  </span>
                  <span
                    aria-hidden
                    className="h-1 w-full overflow-hidden rounded-full bg-black/[0.05]"
                  >
                    <span
                      className="block h-full rounded-full"
                      style={{ width: `${(c.n / max) * 100}%`, background: BLUES[i] }}
                    />
                  </span>
                </li>
              ))}
            </ul>
            {picked && (
              <p className="text-[12px] text-ink-muted">
                {picked.mismatches > 0 ? (
                  <span className="font-medium text-accent">
                    {picked.mismatches} mismatch{picked.mismatches === 1 ? '' : 'es'}
                  </span>
                ) : (
                  'No mismatches'
                )}{' '}
                on this day.
              </p>
            )}
          </aside>
        </div>
      </div>
    </Tile>
  )
}
