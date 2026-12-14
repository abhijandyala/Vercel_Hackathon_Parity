'use client'

import { useState } from 'react'

import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { useDashboard } from '@/components/dashboard/DashboardProvider'
import { SmoothChart } from '@/components/dashboard/ui/SmoothChart'
import { Tile } from '@/components/dashboard/ui/Tile'
import { checkTimeline, cohorts } from '@/lib/dashboard/selectors'
import { formatCents } from '@/lib/design/status'

import { checkLabels, cohortName } from './labels'

const dollars = (cents?: number) => (cents === undefined ? null : cents / 100)

/** Price per check for one customer group at a time: AI agent, website, and should-be. */
export function PriceOverTime() {
  const { state, provenance } = useDashboard()
  const points = checkTimeline(state)
  const names = cohorts(state).filter((c) => points.some((p) => p.cohorts[c]))
  const [picked, setPicked] = useState<string | undefined>(undefined)
  const cohort = picked && names.includes(picked) ? picked : names[0]

  if (points.length === 0 || !cohort) {
    return null
  }
  const labels = checkLabels(points)
  const pick = (key: 'agent_cents' | 'browser_cents' | 'expected_cents') =>
    points.map((p) => dollars(p.cohorts[cohort]?.[key]))

  return (
    <Tile
      title={
        <span className="flex flex-wrap items-center gap-3">
          Over time <ProvenanceBadge provenance={provenance} />
        </span>
      }
      info="The price at each check for one customer group: AI agent, your website, and what it should be. Hover or use the arrow keys to read each check."
    >
      {names.length > 1 && (
        <div
          role="group"
          aria-label="Customer group"
          className="mb-3 inline-flex w-fit gap-1 rounded-full bg-black/[0.04] p-1"
        >
          {names.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={n === cohort}
              onClick={() => setPicked(n)}
              className={`rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${
                n === cohort ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink'
              }`}
            >
              {cohortName(n)}
            </button>
          ))}
        </div>
      )}
      <SmoothChart
        label={`Price per check for ${cohortName(cohort).toLowerCase()}`}
        labels={points.map((p) => labels.get(p.event_id)?.short ?? 'Check')}
        format={(v) => formatCents(Math.round(v * 100))}
        tickFormat={(v) => `$${v}`}
        height={180}
        series={[
          { name: 'AI agent', values: pick('agent_cents'), tone: 'blue', fill: true },
          { name: 'Your website', values: pick('browser_cents'), tone: 'ink' },
          { name: 'Should be', values: pick('expected_cents'), tone: 'muted', dashed: true },
        ]}
      />
    </Tile>
  )
}
