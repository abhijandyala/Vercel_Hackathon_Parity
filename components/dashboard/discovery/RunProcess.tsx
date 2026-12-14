'use client'

import {
  CircleAlert,
  CircleCheck,
  Gauge,
  ListChecks,
  Loader2,
  MessageSquareText,
  ScanSearch,
  Tag,
} from 'lucide-react'

import type { AeoAssistant, AeoAssistantId, AeoQuestionResult } from '@/lib/aeo/types'

import { Tile } from '../ui/Tile'
import { BrandMark } from './BrandMark'

export const STAGES = [
  { label: 'Ask', note: '40 questions', icon: MessageSquareText },
  { label: 'Collect answers', note: 'read every reply', icon: ListChecks },
  { label: 'Find your store', note: 'named or linked?', icon: ScanSearch },
  { label: 'Check the price', note: 'against your website', icon: Tag },
  { label: 'Score', note: 'mentions, price, rank', icon: Gauge },
] as const

/** Total length of a full check, in ms. Assistant i runs from i·STAGGER to SPAN + i·STAGGER. */
export const RUN_MS = 8000
export const STAGGER = 350
const SPAN = RUN_MS - 5 * STAGGER

export const windowOf = (i: number) => ({ start: i * STAGGER, end: SPAN + i * STAGGER })

/** How far assistant i is: stages fully done (0–5) and the fraction of the current one. */
function progressOf(i: number, elapsed: number) {
  const { start, end } = windowOf(i)
  const f = Math.min(1, Math.max(0, (elapsed - start) / (end - start)))
  return { started: elapsed >= start, done: Math.floor(f * 5 + 1e-9), f }
}

type Line = { at: number; text: string; flag: boolean }

/** The live log: plain lines, timed to when each assistant reaches each stage. */
export function logLines(assistants: AeoAssistant[], questions: AeoQuestionResult[]): Line[] {
  const lines: Line[] = []
  assistants.forEach((a, i) => {
    const { start, end } = windowOf(i)
    const stage = (end - start) / 5
    lines.push({
      at: start + 1,
      text: `${a.name} · asking ${a.questionsPerRun} questions`,
      flag: false,
    })
    const qs = questions.filter((q) => q.assistantId === a.id)
    qs.forEach((q, j) => {
      const at = start + stage * (2 + ((j + 1) / (qs.length + 1)) * 2)
      const tail =
        q.outcome === 'found'
          ? `${q.said} · matches your website`
          : q.outcome === 'wrong_price'
            ? `${q.said} · flagged`
            : `${q.said} · your store is missing`
      lines.push({ at, text: `${a.name} · ‘${q.question}’ · ${tail}`, flag: q.outcome !== 'found' })
    })
    lines.push({ at: end, text: `${a.name} · scored`, flag: false })
  })
  return lines.sort((x, y) => x.at - y.at)
}

function Cell({ state }: { state: 'pending' | 'active' | 'ok' | 'warn' }) {
  if (state === 'active')
    return <Loader2 aria-label="Working" className="h-4 w-4 animate-spin text-accent" />
  if (state === 'ok') return <CircleCheck aria-label="Done" className="h-4 w-4 text-pass" />
  if (state === 'warn')
    return <CircleAlert aria-label="Needs a look" className="h-4 w-4 text-blocked" />
  return <span aria-label="Waiting" className="h-1.5 w-1.5 rounded-full bg-black/15" />
}

export type RunSummary = { checked: number; newRightPrice: number; newToFix: number }

/** The cross-check, drawn live: a five-stage pipeline, one row per assistant, and a log. */
export function RunProcess({
  assistants,
  questions,
  elapsed,
  summary,
}: {
  assistants: AeoAssistant[]
  questions: AeoQuestionResult[]
  elapsed: number
  summary: RunSummary | null
}) {
  const t = summary ? RUN_MS : elapsed
  const pct = Math.min(100, Math.round((t / RUN_MS) * 100))
  const activeStage = summary ? 5 : Math.min(4, Math.floor((t / RUN_MS) * 5))
  const lines = logLines(assistants, questions).filter((l) => l.at <= t)
  const has = (id: AeoAssistantId, o: AeoQuestionResult['outcome']) =>
    questions.some((q) => q.assistantId === id && q.outcome === o)

  return (
    <Tile
      title={summary ? 'Cross-check complete' : 'Cross-checking every assistant…'}
      info="We ask each assistant the same questions, read every answer, look for your store, and compare any price it quotes with the price on your website."
    >
      <ol aria-label="Steps" className="grid grid-cols-5 gap-2">
        {STAGES.map((s, k) => {
          const Icon = s.icon
          const state = k < activeStage ? 'done' : k === activeStage ? 'active' : 'next'
          return (
            <li
              key={s.label}
              aria-current={state === 'active' ? 'step' : undefined}
              className={`flex min-w-0 flex-col gap-1 rounded-[8px] border px-3 py-2 transition-colors ${
                state === 'active'
                  ? 'border-accent bg-accent-soft text-accent'
                  : state === 'done'
                    ? 'border-black/[0.06] text-ink'
                    : 'border-black/[0.06] text-ink-muted'
              }`}
            >
              <span className="flex items-center gap-1.5 text-[13px] font-medium">
                {state === 'done' ? (
                  <CircleCheck aria-hidden className="h-3.5 w-3.5 shrink-0 text-pass" />
                ) : (
                  <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="truncate">{s.label}</span>
              </span>
              <span className="truncate text-[12px] opacity-80">{s.note}</span>
            </li>
          )
        })}
      </ol>
      <div
        role="progressbar"
        aria-label="Check progress"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1 overflow-hidden rounded-full bg-black/[0.06]"
      >
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-150"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <table className="w-full text-[13px]">
          <caption className="sr-only">Progress per assistant</caption>
          <thead>
            <tr className="text-left text-[12px] text-ink-muted">
              <th scope="col" className="pb-2 font-normal">
                Assistant
              </th>
              {STAGES.map((s) => (
                <th key={s.label} scope="col" className="pb-2 text-center font-normal">
                  <span className="hidden sm:inline">{s.label}</span>
                  <span className="sm:hidden">{s.label.split(' ')[0]}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {assistants.map((a, i) => {
              const p = progressOf(i, t)
              return (
                <tr key={a.id} className="border-t border-black/[0.06]">
                  <th scope="row" className="py-2 pr-2 text-left font-normal">
                    <span className="flex items-center gap-2">
                      <BrandMark id={a.id} name={a.name} size={26} />
                      <span className="truncate">{a.name}</span>
                    </span>
                  </th>
                  {STAGES.map((s, k) => {
                    const warn =
                      (k === 2 && has(a.id, 'missing')) || (k === 3 && has(a.id, 'wrong_price'))
                    const state =
                      k < p.done
                        ? warn
                          ? 'warn'
                          : 'ok'
                        : k === p.done && p.started
                          ? 'active'
                          : 'pending'
                    return (
                      <td key={s.label} className="py-2">
                        <span className="flex justify-center">
                          <Cell state={state} />
                        </span>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>

        <div className="flex min-w-0 flex-col gap-2 rounded-[8px] bg-black/[0.03] p-3">
          <span className="text-[12px] font-medium text-ink-muted">Live log</span>
          <ol
            aria-label="Live log"
            aria-live="polite"
            className="flex max-h-[220px] flex-col-reverse gap-1.5 overflow-y-auto font-mono text-[12px] leading-[1.45]"
          >
            {[...lines].reverse().map((l) => (
              <li key={l.at + l.text} className={l.flag ? 'text-blocked' : 'text-ink-soft'}>
                {l.text}
              </li>
            ))}
          </ol>
        </div>
      </div>

      {summary && (
        <p
          role="status"
          className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-[8px] border border-black/[0.06] px-3 py-2 text-[13px] text-ink tabular-nums"
        >
          <CircleCheck aria-hidden className="h-4 w-4 text-pass" />
          <span className="font-medium">Run complete</span>
          <span className="text-ink-muted">·</span>
          {summary.checked} answers checked
          <span className="text-ink-muted">·</span>
          {summary.newRightPrice} new right-price answers
          <span className="text-ink-muted">·</span>
          {summary.newToFix} new answer{summary.newToFix === 1 ? '' : 's'} to fix
        </p>
      )}
    </Tile>
  )
}
