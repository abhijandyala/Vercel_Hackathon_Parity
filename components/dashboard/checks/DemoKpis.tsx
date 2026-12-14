'use client'

import { KpiStrip } from '../overview/KpiStrip'

import { demoTotals } from './demoStats'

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
