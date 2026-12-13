'use client'

import { useId, useState } from 'react'

import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { MoneyCell } from '@/components/MoneyCell'
import { StatusPill } from '@/components/StatusPill'
import { checkTimeline, cohorts, quoteGap, type CheckPoint } from '@/lib/dashboard/selectors'
import { formatAt } from '@/lib/dashboard/views'
import { formatCents } from '@/lib/design/status'

import { useDashboard } from './DashboardProvider'

/** The landing chart palette: website blue, agent purple, a wrong price in coral. */
export const SERIES = {
  website: { label: 'Website', color: '#6e9ef0', deep: '#4f86e6' },
  agent: { label: 'AI agent', color: '#b39ae8', deep: '#9478dc' },
} as const
const WRONG = '#ee8a73'
const WRONG_DEEP = '#d9634a'
const SHOULD = '#1f2937'

type Path = keyof typeof SERIES
const PATHS: Path[] = ['website', 'agent']

const W = 440
const H = 260
const M = { top: 30, right: 22, bottom: 54, left: 50 }
const PLOT_W = W - M.left - M.right
const PLOT_H = H - M.top - M.bottom
/** Website and agent points sit a hair apart so equal prices never hide each other. */
const DODGE = { website: -5, agent: 5 } as const

const cents = (p: CheckPoint, cohort: string, key: 'expected' | Path) => {
  const c = p.cohorts[cohort]
  return key === 'expected'
    ? c?.expected_cents
    : key === 'website'
      ? c?.browser_cents
      : c?.agent_cents
}

const gapOf = (p: CheckPoint, cohort: string, path: Path) =>
  quoteGap(p, cohort, path === 'website' ? 'browser' : 'agent')

function niceScale(maxCents: number): { max: number; ticks: number[] } {
  const raw = Math.max(maxCents * 1.15, 100)
  const steps = [100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 25000, 50000, 100000]
  const step = steps.find((s) => raw / s <= 5) ?? Math.ceil(raw / 5 / 100000) * 100000
  const max = Math.ceil(raw / step) * step
  const ticks: number[] = []
  for (let t = 0; t <= max; t += step) {
    ticks.push(t)
  }

  return { max, ticks }
}

const signed = (gap: number) => `${gap > 0 ? '+' : '−'}${formatCents(Math.abs(gap))}`

const STATUS_TEXT = {
  pass: { icon: '✓', word: 'Pass', color: '#166534' },
  fail: { icon: '✕', word: 'Fail', color: '#b91c1c' },
  blocked: { icon: '⊘', word: 'Blocked', color: '#9a3412' },
  review: { icon: '?', word: 'Review', color: '#6d28d9' },
} as const

type Active = { index: number; path: Path } | null

function CohortPanel({
  cohort,
  points,
  scale,
}: {
  cohort: string
  points: CheckPoint[]
  scale: { max: number; ticks: number[] }
}) {
  const uid = useId().replaceAll(':', '')
  const [active, setActive] = useState<Active>(null)
  const n = points.length
  const pad = n > 1 ? 28 : 0
  const x = (i: number) =>
    n > 1 ? M.left + pad + (i * (PLOT_W - 2 * pad)) / (n - 1) : M.left + PLOT_W / 2
  const y = (v: number) => M.top + PLOT_H - (v / scale.max) * PLOT_H

  const pathFor = (key: 'expected' | Path, dodge = 0) => {
    let d = ''
    let open = false
    points.forEach((p, i) => {
      const v = cents(p, cohort, key)
      if (v === undefined) {
        open = false
        return
      }
      d += `${open ? 'L' : 'M'}${(x(i) + dodge).toFixed(1)},${y(v).toFixed(1)} `
      open = true
    })
    return d.trim()
  }

  const areaFor = (path: Path) => {
    const defined = points
      .map((p, i) => ({ i, v: cents(p, cohort, path) }))
      .filter((d): d is { i: number; v: number } => d.v !== undefined)
    if (defined.length < 2) {
      return ''
    }
    const top = defined.map((d) => `${x(d.i) + DODGE[path]},${y(d.v)}`).join(' L')
    const base = y(0)
    return `M${x(defined[0]!.i) + DODGE[path]},${base} L${top} L${x(defined.at(-1)!.i) + DODGE[path]},${base} Z`
  }

  const lastExpectedIndex = points.findLastIndex((p) => cents(p, cohort, 'expected') !== undefined)
  const lastExpected =
    lastExpectedIndex >= 0 ? cents(points[lastExpectedIndex]!, cohort, 'expected') : undefined

  const tip = active ? points[active.index] : undefined
  const tipValue = tip && active ? cents(tip, cohort, active.path) : undefined
  const tipY = tipValue !== undefined ? y(tipValue) : M.top

  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2 px-1">
        <span className="text-[14px] font-medium text-ink">
          {cohort.charAt(0).toUpperCase() + cohort.slice(1)} customers
        </span>
        {lastExpected !== undefined && (
          <span className="font-mono text-[11px] text-ink-muted">
            should be {formatCents(lastExpected)}
          </span>
        )}
      </figcaption>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full overflow-visible"
          role="group"
          aria-label={`Price over time for ${cohort} customers`}
        >
          <defs>
            {PATHS.map((path) => (
              <linearGradient key={path} id={`${uid}-${path}-area`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={SERIES[path].color} stopOpacity="0.22" />
                <stop offset="100%" stopColor={SERIES[path].color} stopOpacity="0" />
              </linearGradient>
            ))}
            {PATHS.map((path) => (
              <linearGradient key={path} id={`${uid}-${path}-line`} x1="0" x2="1" y1="0" y2="0">
                <stop offset="0%" stopColor={SERIES[path].color} />
                <stop offset="100%" stopColor={SERIES[path].deep} />
              </linearGradient>
            ))}
            <filter id={`${uid}-glow`} x="-20%" y="-20%" width="140%" height="160%">
              <feDropShadow
                dx="0"
                dy="3"
                stdDeviation="3"
                floodColor="#283c78"
                floodOpacity="0.18"
              />
            </filter>
          </defs>

          {/* Gridlines and the y axis in dollars */}
          {scale.ticks.map((t) => (
            <g key={t} aria-hidden="true">
              <line
                x1={M.left}
                x2={W - M.right}
                y1={y(t)}
                y2={y(t)}
                stroke={t === 0 ? '#d6d6d6' : '#ececec'}
                strokeDasharray={t === 0 ? undefined : '4 4'}
              />
              <text
                x={M.left - 10}
                y={y(t)}
                dy="0.32em"
                textAnchor="end"
                className="fill-[#9a9a9a] font-mono text-[10.5px]"
              >
                ${(t / 100).toFixed(t % 100 === 0 ? 0 : 2)}
              </text>
            </g>
          ))}

          {/* Vertical guides at each check */}
          {points.map((p, i) => (
            <line
              key={p.event_id}
              aria-hidden="true"
              x1={x(i)}
              x2={x(i)}
              y1={M.top}
              y2={M.top + PLOT_H}
              stroke={active?.index === i ? '#c9d8ee' : '#f3f3f3'}
            />
          ))}

          {/* What this customer should pay: dashed, with a dark tag like the landing chart */}
          <path
            aria-hidden="true"
            d={pathFor('expected')}
            fill="none"
            stroke={SHOULD}
            strokeOpacity={0.6}
            strokeWidth={2}
            strokeDasharray="6 5"
          />
          {lastExpected !== undefined && (
            <g
              aria-hidden="true"
              transform={`translate(${x(lastExpectedIndex)},${y(lastExpected)})`}
            >
              <rect x={n > 1 ? -96 : -48} y={-27} width={96} height={17} rx={3} fill={SHOULD} />
              <text
                x={n > 1 ? -48 : 0}
                y={-15}
                textAnchor="middle"
                className="fill-white text-[10px] font-medium"
              >
                should be {formatCents(lastExpected)}
              </text>
            </g>
          )}

          {/* Soft areas and the two price lines */}
          {PATHS.map((path) => (
            <path
              key={`${path}-area`}
              aria-hidden="true"
              d={areaFor(path)}
              fill={`url(#${uid}-${path}-area)`}
            />
          ))}
          {PATHS.map((path) => (
            <path
              key={path}
              aria-hidden="true"
              d={pathFor(path, DODGE[path])}
              fill="none"
              stroke={`url(#${uid}-${path}-line)`}
              strokeWidth={2.75}
              strokeLinejoin="round"
              strokeLinecap="round"
              filter={`url(#${uid}-glow)`}
            />
          ))}

          {/* Each check: a revision label and Person 2's verdict, in words */}
          {points.map((p, i) => {
            const s = STATUS_TEXT[p.status]
            return (
              <g key={p.event_id} transform={`translate(${x(i)},${M.top + PLOT_H})`}>
                <text
                  y={20}
                  textAnchor="middle"
                  className="fill-ink font-mono text-[12px] font-semibold"
                >
                  {p.revision}
                </text>
                <text
                  y={37}
                  textAnchor="middle"
                  className="text-[10.5px] font-medium"
                  fill={s.color}
                >
                  <tspan aria-hidden="true">{s.icon} </tspan>
                  {s.word}
                  {p.isHistorical ? ' · old rules' : ''}
                </text>
              </g>
            )
          })}

          {/* Points: focusable, with the gap as text when a quote is off the should-be line */}
          {points.flatMap((p, i) =>
            PATHS.map((path) => {
              const v = cents(p, cohort, path)
              if (v === undefined) {
                return null
              }
              const gap = gapOf(p, cohort, path)
              const off = gap !== undefined && gap !== 0
              const cx = x(i) + DODGE[path]
              const cy = y(v)
              const on = active?.index === i && active.path === path
              const expected = cents(p, cohort, 'expected')
              const label = [
                `${p.revision}, ${cohort} customers, ${SERIES[path].label}: ${formatCents(v)}`,
                expected !== undefined ? `should be ${formatCents(expected)}` : 'no expected price',
                off ? `off by ${signed(gap)}` : gap === 0 ? 'matches' : 'not comparable',
                `check ${STATUS_TEXT[p.status].word.toLowerCase()}`,
                formatAt(p.at),
              ].join(', ')

              return (
                <g
                  key={`${p.event_id}-${path}`}
                  role="img"
                  aria-label={label}
                  data-point={`${cohort}:${path}`}
                  tabIndex={0}
                  className="cursor-default outline-none"
                  onFocus={() => setActive({ index: i, path })}
                  onBlur={() => setActive(null)}
                  onMouseEnter={() => setActive({ index: i, path })}
                  onMouseLeave={() => setActive(null)}
                >
                  <circle cx={cx} cy={cy} r={12} fill="transparent" />
                  {on && (
                    <circle cx={cx} cy={cy} r={9.5} fill="none" stroke="#0879cf" strokeWidth={2} />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={5}
                    fill={off ? WRONG : '#fff'}
                    stroke={off ? WRONG_DEEP : SERIES[path].deep}
                    strokeWidth={2.25}
                  />
                  {off && (
                    <text
                      x={cx + (path === 'agent' ? 9 : -9)}
                      y={cy + (gap > 0 ? -9 : 16)}
                      textAnchor={path === 'agent' ? 'start' : 'end'}
                      className="font-mono text-[10px] font-semibold"
                      fill={WRONG_DEEP}
                      aria-hidden="true"
                    >
                      {signed(gap)}
                    </text>
                  )}
                </g>
              )
            }),
          )}
        </svg>

        {tip && active && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-20 w-[200px] -translate-x-1/2 -translate-y-[calc(100%+14px)] rounded-[14px] border border-[#e3e3e3] bg-white/95 p-3 text-[12px] shadow-[0_10px_28px_rgba(0,0,0,.14)] backdrop-blur"
            style={{
              left: `${((x(active.index) + DODGE[active.path]) / W) * 100}%`,
              top: `${(tipY / H) * 100}%`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[12px] font-semibold text-ink">
                {tip.revision} · {tip.kind}
              </span>
              <span className="font-medium" style={{ color: STATUS_TEXT[tip.status].color }}>
                {STATUS_TEXT[tip.status].word}
              </span>
            </div>
            <div className="mt-0.5 text-[11px] text-ink-muted">{formatAt(tip.at)}</div>
            <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
              {(['expected', 'website', 'agent'] as const).map((k) => {
                const v = cents(tip, cohort, k)
                const gap = k === 'expected' ? undefined : gapOf(tip, cohort, k)
                return (
                  <div key={k} className="contents">
                    <dt
                      className={`flex items-center gap-1.5 ${active.path === k ? 'font-medium text-ink' : 'text-ink-muted'}`}
                    >
                      {k === 'expected' ? (
                        <span className="w-2.5 border-t-2 border-dashed border-[#1f2937]/60" />
                      ) : (
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ background: SERIES[k].color }}
                        />
                      )}
                      {k === 'expected' ? 'Should be' : SERIES[k].label}
                    </dt>
                    <dd className="text-right font-mono tabular-nums">
                      {v === undefined ? '–' : formatCents(v)}
                      {gap !== undefined && gap !== 0 && (
                        <span className="ml-1 text-[10.5px]" style={{ color: WRONG_DEEP }}>
                          {signed(gap)}
                        </span>
                      )}
                    </dd>
                  </div>
                )
              })}
            </dl>
          </div>
        )}
      </div>
    </figure>
  )
}

function ChartTable({ points, names }: { points: CheckPoint[]; names: string[] }) {
  return (
    <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
      <caption className="sr-only">Price over time, one row per check and customer group</caption>
      <thead>
        <tr className="border-b border-line text-[11px] tracking-[0.06em] text-ink-muted uppercase">
          <th scope="col" className="py-2 pr-3 font-medium">
            Check
          </th>
          <th scope="col" className="py-2 pr-3 font-medium">
            Time
          </th>
          <th scope="col" className="py-2 pr-3 font-medium">
            Customers
          </th>
          <th scope="col" className="py-2 pr-3 text-right font-medium">
            Should be
          </th>
          <th scope="col" className="py-2 pr-3 text-right font-medium">
            Website
          </th>
          <th scope="col" className="py-2 pr-3 text-right font-medium">
            AI agent
          </th>
          <th scope="col" className="py-2 font-medium">
            Verdict
          </th>
        </tr>
      </thead>
      <tbody>
        {points.flatMap((p) =>
          names.map((cohort) => (
            <tr key={`${p.event_id}-${cohort}`} className="border-b border-line-soft">
              <th scope="row" className="py-2 pr-3 font-mono font-semibold">
                {p.revision}
              </th>
              <td className="py-2 pr-3 text-ink-muted">{formatAt(p.at)}</td>
              <td className="py-2 pr-3 capitalize">{cohort}</td>
              <td className="py-2 pr-3 text-right">
                <MoneyCell cents={p.cohorts[cohort]?.expected_cents} />
              </td>
              <td className="py-2 pr-3 text-right">
                <MoneyCell cents={p.cohorts[cohort]?.browser_cents} />
              </td>
              <td className="py-2 pr-3 text-right">
                <MoneyCell cents={p.cohorts[cohort]?.agent_cents} />
              </td>
              <td className="py-2">
                <StatusPill status={p.status} />
              </td>
            </tr>
          )),
        )}
      </tbody>
    </table>
  )
}

/** Price over time: one point per check, website and agent against what each customer should pay. */
export function PriceChart() {
  const { state, provenance } = useDashboard()
  const [asTable, setAsTable] = useState(false)
  const points = checkTimeline(state)
  const names = cohorts(state).filter((c) => points.some((p) => p.cohorts[c]))
  const tableId = useId()

  if (points.length === 0) {
    return null
  }
  const maxCents = Math.max(
    ...points.flatMap((p) =>
      Object.values(p.cohorts).flatMap((c) =>
        [c.expected_cents, c.browser_cents, c.agent_cents].filter(
          (v): v is number => v !== undefined,
        ),
      ),
    ),
    0,
  )
  const scale = niceScale(maxCents)

  return (
    <section
      aria-labelledby="price-over-time"
      className="border border-black/[0.06] bg-white shadow-[0_20px_50px_rgba(0,0,0,.06)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] px-5 py-4">
        <div>
          <h3 id="price-over-time" className="text-[15px] font-medium text-ink">
            Price over time
          </h3>
          <p className="text-[12px] text-ink-muted">
            Each point is one check. Hover or focus a point for its time and prices.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <ProvenanceBadge provenance={provenance} />
          <button
            type="button"
            aria-expanded={asTable}
            aria-controls={tableId}
            onClick={() => setAsTable(!asTable)}
            className="pill pill-sm pill-secondary !h-8 !text-[13px]"
          >
            {asTable ? 'Show as graph' : 'Show as table'}
          </button>
        </div>
      </div>

      <div className="bg-dots-soft relative bg-[#f5f5f5] p-4 sm:px-[30px] sm:pt-[30px] sm:pb-[26px]">
        <div className="relative">
          {/* Two sheets peeking out underneath give the card physical depth. */}
          <div
            aria-hidden="true"
            className="absolute inset-x-6 -bottom-4 hidden h-10 rounded-[6px] border border-[#e6e6e6] bg-white/70 shadow-[0_6px_14px_rgba(0,0,0,.04)] sm:block"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-3 -bottom-2 hidden h-10 rounded-[6px] border border-[#e6e6e6] bg-white shadow-[0_6px_14px_rgba(0,0,0,.05)] sm:block"
          />
          <div className="relative rounded-[6px] border border-[#e3e3e3] bg-white shadow-[0_1px_2px_rgba(0,0,0,.04),0_14px_34px_rgba(0,0,0,.08)]">
            {!asTable && (
              <div className="grid gap-x-8 gap-y-6 px-4 pt-5 pb-3 sm:px-6 md:grid-cols-2">
                {names.map((cohort) => (
                  <CohortPanel key={cohort} cohort={cohort} points={points} scale={scale} />
                ))}
              </div>
            )}
            <div id={tableId} className={asTable ? 'overflow-x-auto px-5 py-4' : 'sr-only'}>
              <ChartTable points={points} names={names} />
            </div>
            {!asTable && (
              <ul className="flex flex-wrap gap-x-5 gap-y-1.5 border-t border-[#ececec] px-5 py-3 text-[11.5px] text-ink-muted">
                {PATHS.map((path) => (
                  <li key={path} className="flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="h-[3px] w-4 rounded-full"
                      style={{
                        background: `linear-gradient(90deg,${SERIES[path].color},${SERIES[path].deep})`,
                      }}
                    />
                    {SERIES[path].label}
                  </li>
                ))}
                <li className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-4 border-t-2 border-dashed border-[#1f2937]/60"
                  />
                  Should be
                </li>
                <li className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full border-2"
                    style={{ background: WRONG, borderColor: WRONG_DEEP }}
                  />
                  Off the should-be price, with the gap
                </li>
                <li className="ml-auto">
                  Pass / Fail under each check is the verifier&apos;s verdict
                </li>
              </ul>
            )}
          </div>
        </div>
        <p className="relative mt-7 text-[11px] text-ink-muted">
          Prices exactly as the verifier reported them, in dollars. Parity does not recompute them.
        </p>
      </div>
    </section>
  )
}
