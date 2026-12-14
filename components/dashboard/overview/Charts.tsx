'use client'

import { DEMO_VISIBILITY, DEMO_VISIBILITY_WEEKS } from '@/lib/dashboard/demoVisibility'
import { checkTimeline, cohorts, quoteGap } from '@/lib/dashboard/selectors'
import { formatCents } from '@/lib/design/status'

import { useDashboard } from '../DashboardProvider'
import { SmoothChart } from '../ui/SmoothChart'
import { Tile } from '../ui/Tile'

import { customers, plainLabels } from './plain'

const dollars = (v: number) => formatCents(Math.round(v * 100))
const toDollars = (cents?: number) => (cents === undefined ? null : cents / 100)

/** What the AI agent and the website were quoted at each check, against what it should be. */
export function PriceTile() {
  const { state, demo } = useDashboard()
  const points = checkTimeline(state).filter((p) => !p.isHistorical)
  const names = cohorts(state)
  // The customer group that had a gap, so the line shows the gap closing.
  const cohort =
    names.find((c) =>
      points.some((p) => {
        const gap = quoteGap(p, c, 'agent')
        return gap !== undefined && gap !== 0
      }),
    ) ?? names[0]

  if (!cohort || points.length === 0) {
    return null
  }
  const at = (key: 'agent_cents' | 'browser_cents' | 'expected_cents') =>
    points.map((p) => toDollars(p.cohorts[cohort]?.[key]))

  return (
    <Tile
      title="Price gap over checks"
      info="What the AI agent and your website were charged at each check, against what the price should be. Hover a point for the prices."
      href="/dashboard/checks"
    >
      <p className="-mt-2 text-[13px] text-ink-muted">For {customers(cohort)}</p>
      <SmoothChart
        label={`Price for ${customers(cohort)} at each check`}
        labels={plainLabels(points)}
        format={dollars}
        tickFormat={(v) => `$${v}`}
        height={demo ? 220 : 150}
        series={[
          { name: 'AI agent', values: at('agent_cents'), tone: 'blue', fill: true },
          { name: 'Your website', values: at('browser_cents'), tone: 'ink' },
          { name: 'Should be', values: at('expected_cents'), tone: 'muted', dashed: true },
        ]}
      />
    </Tile>
  )
}

/** Sample AI-visibility trend: only for the demo store. */
export function VisibilityTile() {
  const { demo } = useDashboard()
  if (!demo) {
    return null
  }

  return (
    <Tile
      title="AI visibility trend"
      info="Out of the shopping questions we track, how often each AI assistant's answer mentions your store, by week."
      href="/dashboard/discovery"
    >
      <SmoothChart
        label="Share of shopping questions whose AI answer mentions your store, by week"
        labels={DEMO_VISIBILITY_WEEKS}
        format={(v) => `${v}%`}
        height={200}
        minZero
        series={[
          { name: 'ChatGPT', values: DEMO_VISIBILITY.ChatGPT, tone: 'blue', fill: true },
          { name: 'Perplexity', values: DEMO_VISIBILITY.Perplexity, tone: 'ink' },
          { name: 'Gemini', values: DEMO_VISIBILITY.Gemini, tone: 'muted' },
        ]}
      />
    </Tile>
  )
}
