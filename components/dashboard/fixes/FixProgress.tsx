'use client'

import { Check, X } from 'lucide-react'

import { useDashboard } from '@/components/dashboard/DashboardProvider'
import { Tile } from '@/components/dashboard/ui/Tile'
import { currentAttempt, issue } from '@/lib/case/selectors'
import { formatAt } from '@/lib/dashboard/views'

import { relativeTime, useNow } from './time'

type Step = { name: string; at?: string; bad?: boolean }

/** Problem found → fix proposed → tested on a copy → checked again, left to right. */
export function FixProgress() {
  const { state } = useDashboard()
  const now = useNow()
  const opened = issue(state)
  const a = currentAttempt(state)
  const steps: Step[] = [
    { name: 'Problem found', at: opened?.at },
    { name: 'Fix proposed', at: a?.claim.at },
    { name: 'Tested on a copy', at: a?.preview?.at },
    {
      name: 'Checked again',
      at: a?.retest?.at,
      bad: a?.stage === 'retest_failed' || a?.stage === 'retest_blocked',
    },
  ]
  const next = steps.findIndex((s) => !s.at)

  return (
    <Tile
      title="Progress"
      info="The four steps every fix goes through before you decide. Hover a time to see the exact moment."
    >
      <ol className="grid grid-cols-2 gap-y-3 sm:grid-cols-4">
        {steps.map((s, i) => {
          const done = s.at !== undefined
          const current = i === next
          return (
            <li
              key={s.name}
              aria-current={current ? 'step' : undefined}
              className="relative flex flex-col gap-1.5 pr-3"
            >
              <div className="flex items-center">
                <span
                  className={`relative z-10 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                    s.bad
                      ? 'bg-fail text-white'
                      : done
                        ? 'bg-accent text-white'
                        : current
                          ? 'border-2 border-accent bg-white text-accent'
                          : 'border-2 border-black/10 bg-white text-ink-faint'
                  }`}
                >
                  {s.bad ? (
                    <X aria-hidden className="h-3 w-3" />
                  ) : done ? (
                    <Check aria-hidden className="h-3 w-3" />
                  ) : (
                    <span className="text-[10.5px] font-medium">{i + 1}</span>
                  )}
                </span>
                {i < steps.length - 1 && (
                  <span
                    aria-hidden
                    className={`ml-2 hidden h-[2px] flex-1 rounded-full sm:block ${
                      steps[i + 1]!.at ? 'bg-accent' : 'bg-black/[0.07]'
                    }`}
                  />
                )}
              </div>
              <div className="flex flex-col">
                <span
                  className={`text-[13px] font-medium ${
                    s.bad ? 'text-fail' : done || current ? 'text-ink' : 'text-ink-muted'
                  }`}
                >
                  {s.name}
                  {s.bad && <span className="sr-only"> (did not pass)</span>}
                </span>
                <span className="text-[12px] text-ink-muted">
                  {s.at ? (
                    <time dateTime={s.at} title={formatAt(s.at)}>
                      {now === undefined ? formatAt(s.at) : relativeTime(s.at, now)}
                    </time>
                  ) : current ? (
                    'Next'
                  ) : (
                    '–'
                  )}
                </span>
              </div>
            </li>
          )
        })}
      </ol>
    </Tile>
  )
}
