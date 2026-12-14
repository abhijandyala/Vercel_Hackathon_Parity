'use client'

import { Loader2, Play } from 'lucide-react'

import type { AeoAssistant, AeoAssistantId } from '@/lib/aeo/types'

import { Tile } from '../ui/Tile'
import { gain, signed } from './aeo'
import { BrandMark } from './BrandMark'
import { LINE_COLOR } from './palette'

function Sparkline({ values, color }: { values: number[]; color: string }) {
  const w = 88
  const h = 24
  const max = Math.max(...values, 1)
  const min = Math.min(...values)
  const pts = values
    .map((v, i) => {
      const x = (i / Math.max(values.length - 1, 1)) * w
      const y = h - 2 - ((v - min) / (max - min || 1)) * (h - 4)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  return (
    <svg aria-hidden viewBox={`0 0 ${w} ${h}`} width={w} height={h} className="shrink-0">
      <polyline
        points={pts}
        fill="none"
        stroke={color}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** One compact row per assistant; click a row to focus it in the chart and see its answers. */
export function AssistantTable({
  assistants,
  selected,
  lastRuns,
  running,
  onSelect,
  onRun,
}: {
  assistants: AeoAssistant[]
  selected: AeoAssistantId | null
  lastRuns: Partial<Record<AeoAssistantId, string>>
  running: Partial<Record<AeoAssistantId, boolean>>
  onSelect: (id: AeoAssistantId) => void
  onRun: (id: AeoAssistantId) => void
}) {
  return (
    <Tile
      title="Every assistant"
      info="This week's numbers per assistant. Click a row to focus it on the chart and see its answers; Run asks it the 40 questions again."
    >
      <div className="-mx-5 overflow-x-auto">
        <table className="w-full min-w-[720px] text-[13px]">
          <caption className="sr-only">AI assistants</caption>
          <thead>
            <tr className="border-b border-black/[0.06] text-left text-[12px] text-ink-muted">
              <th scope="col" className="px-5 pb-2 font-normal">
                Assistant
              </th>
              <th scope="col" className="pb-2 text-right font-normal">
                Mentions
              </th>
              <th scope="col" className="pb-2 text-right font-normal">
                Right price
              </th>
              <th scope="col" className="pb-2 pl-6 font-normal">
                Best rank
              </th>
              <th scope="col" className="pb-2 font-normal">
                Trend
              </th>
              <th scope="col" className="pb-2 font-normal">
                Change
              </th>
              <th scope="col" className="pb-2 font-normal">
                Last checked
              </th>
              <th scope="col" className="px-5 pb-2">
                <span className="sr-only">Run</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {assistants.map((a) => {
              const on = a.id === selected
              return (
                <tr
                  key={a.id}
                  onClick={() => onSelect(a.id)}
                  className={`cursor-pointer border-b border-black/[0.06] transition-colors last:border-b-0 ${
                    on ? 'bg-accent-soft' : 'hover:bg-black/[0.02]'
                  }`}
                >
                  <th scope="row" className="px-5 py-2.5 text-left font-normal">
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={`Show ${a.name} answers`}
                      onClick={(e) => {
                        e.stopPropagation()
                        onSelect(a.id)
                      }}
                      className="flex items-center gap-2 font-medium text-ink"
                    >
                      <BrandMark id={a.id} name={a.name} size={30} />
                      {a.name}
                    </button>
                  </th>
                  <td className="text-right font-medium tabular-nums">{a.mentionRate}%</td>
                  <td className="text-right tabular-nums">{a.rightPriceRate}%</td>
                  <td className="pl-6 text-ink-soft">
                    {a.topRank ? (
                      <>
                        <span className="font-medium text-ink tabular-nums">
                          #{a.topRank.position}
                        </span>{' '}
                        <span className="text-[12px]">for “{a.topRank.question}”</span>
                      </>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="w-[96px]">
                    <Sparkline values={a.weekly.slice(-7)} color={LINE_COLOR[a.id]} />
                  </td>
                  <td>
                    <span className="rounded-full bg-black/[0.05] px-2 py-0.5 text-[12px] font-medium text-ink tabular-nums">
                      {signed(gain({ ...a, weekly: a.weekly.slice(-7) }))}
                    </span>
                  </td>
                  <td className="text-ink-muted tabular-nums">{lastRuns[a.id] ?? 'never'}</td>
                  <td className="px-5 text-right">
                    <button
                      type="button"
                      aria-label={`Run ${a.name} now`}
                      disabled={running[a.id]}
                      onClick={(e) => {
                        e.stopPropagation()
                        onRun(a.id)
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-black/[0.1] px-2.5 py-1 text-[12px] font-medium text-ink hover:bg-black/[0.03] disabled:opacity-60"
                    >
                      {running[a.id] ? (
                        <Loader2 aria-hidden className="h-3 w-3 animate-spin" />
                      ) : (
                        <Play aria-hidden className="h-3 w-3" />
                      )}
                      {running[a.id] ? 'Running' : 'Run'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Tile>
  )
}
