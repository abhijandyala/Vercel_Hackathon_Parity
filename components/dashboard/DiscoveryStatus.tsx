'use client'

import { CircleCheck, CircleHelp, CircleX } from 'lucide-react'

import { getAeoSnapshot } from '@/lib/aeo/source'
import { caseById } from '@/lib/dashboard/cases'

import { CaseList } from './CaseList'
import { useDashboard } from './DashboardProvider'
import { AiAgents } from './discovery/AiAgents'
import { StatePanel } from './States'
import { UnavailableState } from './UnavailableState'
import { Tile } from './ui/Tile'

const OUTCOMES = [
  {
    icon: CircleCheck,
    word: 'Found',
    color: 'text-pass bg-pass-soft',
    body: 'Names your product with the right price.',
  },
  {
    icon: CircleX,
    word: 'Wrong',
    color: 'text-fail bg-fail-soft',
    body: 'Mentions you, but gets a fact wrong.',
  },
  {
    icon: CircleHelp,
    word: 'Missing',
    color: 'text-idle bg-idle-soft',
    body: 'Leaves your store out.',
  },
] as const

const RELATED = caseById('shopify-mugs')

/**
 * The AI agents tab: how AI shopping assistants see the store, read through lib/aeo/source. Sample
 * numbers only while the demo store is on; otherwise it says runs aren't connected and invents
 * nothing.
 */
export function DiscoveryStatus() {
  const { status, demo } = useDashboard()

  const snapshot = getAeoSnapshot({ demo })

  if (snapshot) {
    return <AiAgents snapshot={snapshot} demo={demo} />
  }

  return (
    <div className="flex flex-col gap-3">
      {status === 'unavailable' ? (
        <UnavailableState />
      ) : (
        <StatePanel
          title="AI agent runs aren't connected yet"
          body="When they are, we'll ask ChatGPT, Claude, Gemini and others about your store."
        />
      )}

      <div className="grid gap-3 lg:grid-cols-3">
        <Tile
          title="What each AI answer can get"
          info="When we check AI answers, each one is sorted into one of these three outcomes."
          className="lg:col-span-2"
        >
          <ul className="-mx-5 flex flex-col border-t border-black/[0.06]">
            {OUTCOMES.map(({ icon: Icon, word, color, body }) => (
              <li
                key={word}
                className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-3 border-b border-black/[0.06] px-5 py-2.5 last:border-b-0"
              >
                <span
                  className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] font-medium ${color}`}
                >
                  <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                  {word}
                </span>
                <span className="text-[13px] text-ink-soft">{body}</span>
              </li>
            ))}
          </ul>
        </Tile>

        {RELATED && (
          <section aria-labelledby="discovery-case" className="flex flex-col gap-2">
            <h2 id="discovery-case" className="text-[13px] font-medium text-ink-muted">
              A real example
            </h2>
            <CaseList cases={[RELATED]} />
          </section>
        )}
      </div>
    </div>
  )
}
