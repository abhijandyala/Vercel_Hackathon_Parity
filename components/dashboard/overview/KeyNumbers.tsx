'use client'

import { DEMO_VISIBILITY, DEMO_VISIBILITY_WEEKS } from '@/lib/dashboard/demoVisibility'
import { coverage, verifiedRepairs } from '@/lib/dashboard/selectors'
import { currentGap, openIssues } from '@/lib/dashboard/views'

import { useDashboard } from '../DashboardProvider'
import { Tile } from '../ui/Tile'

import { KpiStrip } from './KpiStrip'

/** The live case's numbers as one compact strip. Blue only on the one that needs attention. */
export function KeyNumbers() {
  const { state, demo } = useDashboard()
  const c = coverage(state)
  const open = openIssues(state)
  const verified = verifiedRepairs(state)
  const gap = currentGap(state)

  const chatgpt = DEMO_VISIBILITY.ChatGPT
  const first = chatgpt[0]!
  const last = chatgpt.at(-1)!
  const weeks = DEMO_VISIBILITY_WEEKS.length - 1

  return (
    <Tile
      title="Latest check"
      info="The newest results for your store: how many price checks passed, what still needs a fix, and fixes proven by a retest."
      href="/dashboard/checks"
      hrefLabel="See checks"
    >
      <KpiStrip
        items={[
          {
            label: 'Checks passed',
            value: c ? `${c.passed}/${c.planned}` : '—',
            note: c ? (c.notRun > 0 ? `${c.notRun} not run yet` : 'Latest check') : 'None yet',
            info: 'Price checks where your website and AI agents got the right price.',
            accent: open === 0 && (gap.kind === 'gap' || (c !== undefined && c.passed < c.planned)),
          },
          {
            label: 'Open issues',
            value: open,
            note: open > 0 ? 'Not yet approved' : 'All clear',
            info: 'Price problems found that do not have an approved fix yet.',
            accent: open > 0,
          },
          {
            label: 'Fixes verified',
            value: verified,
            note: 'Independent retest',
            info: 'Fixes that were retested and gave every shopper the right price.',
          },
          {
            label: 'AI visibility',
            value: demo ? `${last}%` : '—',
            note: demo ? `+${last - first} pts in ${weeks} weeks` : 'Not tracked yet',
            info: 'How often AI assistants mention your store when people ask shopping questions.',
          },
        ]}
      />
    </Tile>
  )
}
