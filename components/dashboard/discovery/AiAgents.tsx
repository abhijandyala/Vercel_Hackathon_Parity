'use client'

import { ArrowRight } from 'lucide-react'
import { useState } from 'react'

import { runAssistant } from '@/lib/aeo/source'
import type { AeoAssistant, AeoAssistantId, AeoSnapshot } from '@/lib/aeo/types'

import { Tile } from '../ui/Tile'
import { ago, shortDate } from './aeo'
import { AgentsChart, averageSeries, type Metric, type Pick } from './AgentsChart'
import { AssistantTable } from './AssistantTable'
import { BrandMark } from './BrandMark'
import { RunProcess, type RunSummary, windowOf } from './RunProcess'
import { RunStrip } from './RunStrip'
import { QuestionList, TrendingQuestions } from './TrendingQuestions'

const mean = (xs: number[]) =>
  xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : 0

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  )
}

/** Before → after for one answer-quality number, with two small bars. */
function Change({
  label,
  before,
  after,
  max,
  format,
}: {
  label: string
  before: number
  after: number
  max: number
  format: (v: number) => string
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] text-ink-muted">{label}</span>
      <span className="flex items-center gap-2 tabular-nums">
        <span className="text-[18px] font-medium text-ink-muted">{format(before)}</span>
        <ArrowRight aria-hidden className="h-4 w-4 text-accent" />
        <span className="text-[28px] leading-none font-medium tracking-[-0.03em] text-ink">
          {format(after)}
        </span>
      </span>
      <span aria-hidden className="flex flex-col gap-1">
        <span
          className="h-1.5 rounded-full bg-black/[0.08]"
          style={{ width: `${(before / max) * 100}%` }}
        />
        <span
          className="h-1.5 rounded-full bg-accent"
          style={{ width: `${(after / max) * 100}%` }}
        />
      </span>
    </div>
  )
}

/**
 * The AI agents tab, as one picture: a big chart of every assistant, a run button with an
 * automatic schedule, the live cross-check when a run starts, what improved since the merchant
 * started, a compact table of assistants, and the selected assistant's answers. Reads only the
 * AEO snapshot it is given and the lib/aeo/source seam.
 */
export function AiAgents({ snapshot, demo }: { snapshot: AeoSnapshot; demo: boolean }) {
  const [assistants, setAssistants] = useState<AeoAssistant[]>(snapshot.assistants)
  const [labels, setLabels] = useState<string[]>(snapshot.weeks)
  const [picks, setPicks] = useState<Pick[]>(['avg', 'chatgpt', 'claude', 'gemini'])
  const [metric, setMetric] = useState<Metric>('mentions')
  const [range, setRange] = useState<6 | 12>(6)
  const [selected, setSelected] = useState<AeoAssistantId | null>(null)
  const [lastRuns, setLastRuns] = useState<Partial<Record<AeoAssistantId, string>>>(() =>
    Object.fromEntries(snapshot.runs.map((r) => [r.assistantId, r.finishedAt ?? ''])),
  )
  const [single, setSingle] = useState<Partial<Record<AeoAssistantId, boolean>>>({})
  const [phase, setPhase] = useState<'idle' | 'running' | 'done'>('idle')
  const [elapsed, setElapsed] = useState(0)
  const [summary, setSummary] = useState<RunSummary | null>(null)
  const [lastFull, setLastFull] = useState(snapshot.updatedAt)

  const n = labels.length
  const from = Math.max(0, n - range - 1)
  // The headline always covers every assistant, so it doesn't jump as lines are toggled.
  const base = assistants
  const mentionsNow = mean(base.map((a) => a.weekly.at(-1) ?? 0))
  const current = assistants.find((a) => a.id === selected) ?? assistants[0]
  const sinceAt = Math.max(0, labels.indexOf(snapshot.since.week))
  const at = (m: Metric, i: number) => averageSeries(assistants, m, n)[i] ?? 0

  async function runAll() {
    const reduce = prefersReducedMotion()
    setPhase('running')
    setSummary(null)
    setElapsed(0)
    const t0 = Date.now()
    const timer = reduce ? null : setInterval(() => setElapsed(Date.now() - t0), 100)
    const results = await Promise.all(
      assistants.map((a, i) =>
        runAssistant(a.id, { demo, durationMs: reduce ? 0 : windowOf(i).end }),
      ),
    )
    if (timer) clearInterval(timer)
    const done = results.filter((r) => r.status === 'done')
    if (done.length === 0) {
      setPhase('idle')
      return
    }
    // The run is the newest point: append it, or replace the last one if it was a run today.
    const replace = labels.at(-1) === 'Today'
    const put = (xs: number[], v: number | undefined) =>
      v === undefined ? xs : [...(replace ? xs.slice(0, -1) : xs), v]
    setAssistants((as) =>
      as.map((a) => {
        const r = done.find((x) => x.assistantId === a.id)
        if (!r || r.mentionRate === undefined) return a
        return {
          ...a,
          mentionRate: r.mentionRate,
          rightPriceRate: r.rightPriceRate ?? a.rightPriceRate,
          weekly: put(a.weekly, r.mentionRate),
          rightPriceWeekly: put(a.rightPriceWeekly, r.rightPriceRate ?? a.rightPriceRate),
          rankWeekly: put(a.rankWeekly, r.rank ?? a.rankWeekly.at(-1)),
        }
      }),
    )
    if (!replace) setLabels((l) => [...l, 'Today'])
    const finished = new Date().toISOString()
    setLastRuns((l) => ({
      ...l,
      ...Object.fromEntries(done.map((r) => [r.assistantId, finished])),
    }))
    setLastFull(finished)
    setSummary({
      checked: done.reduce((s, r) => s + r.questionsAsked, 0),
      newRightPrice: done.reduce((s, r) => s + (r.newRightPrice ?? 0), 0),
      newToFix: done.reduce((s, r) => s + (r.newToFix ?? 0), 0),
    })
    setElapsed(windowOf(assistants.length - 1).end)
    setPhase('done')
  }

  async function runOne(id: AeoAssistantId) {
    setSingle((r) => ({ ...r, [id]: true }))
    const result = await runAssistant(id, { demo })
    setSingle((r) => ({ ...r, [id]: false }))
    if (result.finishedAt) setLastRuns((l) => ({ ...l, [id]: result.finishedAt! }))
  }

  function select(id: AeoAssistantId) {
    setSelected(id)
    setPicks(['avg', id])
  }

  return (
    <div className="flex flex-col gap-3">
      <AgentsChart
        assistants={assistants}
        labels={labels}
        picks={picks}
        onToggle={(p) =>
          setPicks((ps) => (ps.includes(p) ? ps.filter((x) => x !== p) : [...ps, p]))
        }
        metric={metric}
        onMetric={setMetric}
        range={range}
        onRange={setRange}
        headline={{
          mentions: mentionsNow,
          mentionsGain: mentionsNow - mean(base.map((a) => a.weekly[from] ?? 0)),
          price: mean(base.map((a) => a.rightPriceWeekly.at(-1) ?? a.rightPriceRate)),
          rank: mean(base.map((a) => a.rankWeekly.at(-1) ?? 0)),
          toFix: snapshot.questions.filter(
            (q) => q.outcome !== 'found' && base.some((a) => a.id === q.assistantId),
          ).length,
          rangeLabel: `${range} weeks`,
        }}
      />

      <RunStrip
        running={phase === 'running'}
        lastFull={ago(lastFull)}
        onRun={() => void runAll()}
      />

      {phase !== 'idle' && (
        <RunProcess
          assistants={assistants}
          questions={snapshot.questions}
          elapsed={elapsed}
          summary={phase === 'done' ? summary : null}
        />
      )}

      <Tile
        title="Since you started"
        info={`How AI answers about your store changed since ${snapshot.since.week}, when you started fixing them. These measure answer quality only.`}
      >
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Change
            label="Mentions"
            before={at('mentions', sinceAt)}
            after={at('mentions', n - 1)}
            max={100}
            format={(v) => `${v}%`}
          />
          <Change
            label="Right price"
            before={at('price', sinceAt)}
            after={at('price', n - 1)}
            max={100}
            format={(v) => `${v}%`}
          />
          <Change
            label="Avg rank (lower is better)"
            before={at('rank', sinceAt)}
            after={at('rank', n - 1)}
            max={Math.max(at('rank', sinceAt), 1)}
            format={(v) => `#${v}`}
          />
          <div className="flex flex-col gap-2">
            <span className="text-[13px] text-ink-muted">Wrong answers fixed</span>
            <span className="text-[28px] leading-none font-medium tracking-[-0.03em] text-ink tabular-nums">
              {snapshot.since.answersFixed}
            </span>
            <span className="text-[12px] text-ink-muted">since {snapshot.since.week}</span>
          </div>
        </div>
        <p className="text-[12px] text-ink-muted">
          Sales impact not measured · these are answer-quality numbers
        </p>
      </Tile>

      <AssistantTable
        assistants={assistants}
        selected={selected}
        lastRuns={Object.fromEntries(
          Object.entries(lastRuns).map(([id, iso]) => [id, ago(iso || null)]),
        )}
        running={single}
        onSelect={select}
        onRun={(id) => void runOne(id)}
      />

      {current && (
        <div className="grid gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Tile
            title={
              <span className="flex items-center gap-2">
                <BrandMark id={current.id} name={current.name} size={28} />
                What {current.name} said
              </span>
            }
            info={`Sample answers from the last ${current.name} run, and whether each named your store with the right price.`}
          >
            <QuestionList
              key={current.id}
              questions={snapshot.questions.filter((q) => q.assistantId === current.id)}
              assistants={assistants}
              idPrefix={`agent-${current.id}`}
            />
          </Tile>
          <Tile
            title="Improvements"
            info="When AI answers about your store got better, and the fix behind it."
          >
            <ol aria-label="Improvements" className="flex flex-col gap-2.5">
              {snapshot.improvements.map((h) => {
                const a = assistants.find((x) => x.id === h.assistantId)
                return (
                  <li
                    key={h.text}
                    className={`flex items-start gap-3 text-[13px] leading-5 ${
                      h.assistantId === current.id ? 'text-ink' : 'text-ink-soft'
                    }`}
                  >
                    <span className="w-12 shrink-0 text-ink-muted tabular-nums">
                      {shortDate(h.date)}
                    </span>
                    {a && (
                      <span className="mt-0.5">
                        <BrandMark id={a.id} name={a.name} size={24} />
                      </span>
                    )}
                    <span>{h.text}</span>
                  </li>
                )
              })}
            </ol>
          </Tile>
        </div>
      )}

      <TrendingQuestions questions={snapshot.questions} assistants={assistants} />

      <p className="text-[12px] text-ink-muted">
        Sample data. AI answers are checked separately from price. Sales impact not measured.
      </p>
    </div>
  )
}
