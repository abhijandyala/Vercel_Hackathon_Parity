'use client'

import type { AeoAssistant, AeoAssistantId } from '@/lib/aeo/types'

import { SmoothChart } from '../ui/SmoothChart'
import { Tile } from '../ui/Tile'
import { BrandMark } from './BrandMark'
import { LINE_COLOR } from './palette'

export type Metric = 'mentions' | 'price' | 'rank'
export type Pick = AeoAssistantId | 'avg'

const METRICS: { id: Metric; label: string }[] = [
  { id: 'mentions', label: 'Mentions' },
  { id: 'price', label: 'Right price' },
  { id: 'rank', label: 'Rank' },
]

export const seriesOf = (a: AeoAssistant, m: Metric) =>
  m === 'mentions' ? a.weekly : m === 'price' ? a.rightPriceWeekly : a.rankWeekly

const avg = (xs: number[]) =>
  xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : 0

/** Average of the assistants' series, point by point. */
export const averageSeries = (as: AeoAssistant[], m: Metric, n: number) =>
  Array.from({ length: n }, (_, i) => avg(as.map((a) => seriesOf(a, m)[i] ?? 0)))

export type Headline = {
  mentions: number
  mentionsGain: number
  price: number
  rank: number
  toFix: number
  rangeLabel: string
}

/** One big, obvious toggle per line: logo, name, latest value, and a check when it's on. */
function Picker({
  on,
  color,
  name,
  value,
  icon,
  onClick,
}: {
  on: boolean
  color: string
  name: string
  value: string
  icon: React.ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={name}
      onClick={onClick}
      style={on ? { borderColor: color, boxShadow: `0 0 0 1px ${color}` } : undefined}
      className={`relative flex min-w-0 items-center gap-2.5 rounded-[10px] border bg-white py-2.5 pr-8 pl-2.5 text-left transition-all ${
        on ? '' : 'border-black/[0.07] opacity-55 grayscale hover:opacity-90 hover:grayscale-0'
      }`}
    >
      {icon}
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[13px] font-medium text-ink">
          {name.replace('All assistants (average)', 'Average of all').replace('Microsoft ', '')}
        </span>
        <span
          className="text-[13px] font-semibold tabular-nums"
          style={{ color: on ? color : undefined }}
        >
          {value}
        </span>
      </span>
      <span
        aria-hidden
        style={on ? { background: color, borderColor: color } : undefined}
        className="absolute top-1/2 right-2.5 flex h-[18px] w-[18px] -translate-y-1/2 items-center justify-center rounded-full border border-black/[0.15] text-[10px] leading-none text-white"
      >
        {on ? '✓' : ''}
      </span>
    </button>
  )
}

function Tabs<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { id: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-full bg-black/[0.05] p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
            value === o.id ? 'bg-white text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Stat({
  label,
  value,
  note,
  big,
  accent,
}: {
  label: string
  value: string
  note?: string
  big?: boolean
  accent?: boolean
}) {
  return (
    <div className="flex flex-col gap-1 border-b border-black/[0.06] py-3 first:pt-0 last:border-b-0">
      <span className="text-[13px] text-ink-muted">{label}</span>
      <span className="flex items-baseline gap-2">
        <span
          className={`leading-none font-medium tracking-[-0.03em] tabular-nums ${
            big ? 'text-[32px]' : 'text-[24px]'
          } ${accent ? 'text-accent' : 'text-ink'}`}
        >
          {value}
        </span>
        {note && <span className="text-[12px] font-medium text-ink-soft">{note}</span>}
      </span>
    </div>
  )
}

/** The centerpiece: one big chart of every assistant, with toggles, and the selection's numbers. */
export function AgentsChart({
  assistants,
  labels,
  picks,
  onToggle,
  metric,
  onMetric,
  range,
  onRange,
  headline,
}: {
  assistants: AeoAssistant[]
  labels: string[]
  picks: Pick[]
  onToggle: (p: Pick) => void
  metric: Metric
  onMetric: (m: Metric) => void
  range: 6 | 12
  onRange: (r: 6 | 12) => void
  headline: Headline
}) {
  const n = labels.length
  const from = Math.max(0, n - range - 1)
  const cut = <T,>(v: T[]) => v.slice(from)
  const unit = metric === 'rank' ? (v: number) => `#${v}` : (v: number) => `${v}%`
  const series = [
    ...(picks.includes('avg')
      ? [
          {
            name: 'All assistants (average)',
            values: cut(averageSeries(assistants, metric, n)),
            tone: 'blue' as const,
            color: LINE_COLOR.avg,
            fill: true,
          },
        ]
      : []),
    ...assistants
      .filter((a) => picks.includes(a.id))
      .map((a) => ({
        name: a.name,
        values: cut(seriesOf(a, metric)),
        tone: 'ink' as const,
        color: LINE_COLOR[a.id],
      })),
  ]
  const what =
    metric === 'mentions'
      ? 'How often each AI mentions your store when shoppers ask'
      : metric === 'price'
        ? 'How often those mentions quote your real price'
        : 'Where your store ranks in AI answers (lower is better)'

  return (
    <Tile
      title="How often AI assistants mention you"
      info="Each week we ask every assistant the same 40 shopping questions. Pick assistants to compare them; switch to right price or rank to see answer quality."
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_220px]">
        <div className="flex min-w-0 flex-col gap-3">
          <p className="text-[14px] text-ink-soft">
            <span className="font-medium text-ink">{what}</span>, week by week. Click a logo to add
            or remove its line.
          </p>
          <div
            role="group"
            aria-label="Assistants on the chart"
            className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4"
          >
            <Picker
              on={picks.includes('avg')}
              color={LINE_COLOR.avg}
              name="All assistants (average)"
              value={unit(averageSeries(assistants, metric, n).at(-1) ?? 0)}
              onClick={() => onToggle('avg')}
              icon={
                <span
                  aria-hidden
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-accent text-[11px] font-semibold text-white"
                >
                  All
                </span>
              }
            />
            {assistants.map((a) => (
              <Picker
                key={a.id}
                on={picks.includes(a.id)}
                color={LINE_COLOR[a.id]}
                name={a.name}
                value={unit(seriesOf(a, metric).at(-1) ?? 0)}
                onClick={() => onToggle(a.id)}
                icon={<BrandMark id={a.id} name={a.name} size={32} />}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Tabs label="Measure" value={metric} options={METRICS} onChange={onMetric} />
            <Tabs
              label="Time range"
              value={String(range) as '6' | '12'}
              options={[
                { id: '6', label: '6 weeks' },
                { id: '12', label: '12 weeks' },
              ]}
              onChange={(v) => onRange(Number(v) as 6 | 12)}
            />
          </div>
          {series.length > 0 ? (
            <SmoothChart
              label={
                metric === 'mentions'
                  ? 'How often AI answers mention your store, by week'
                  : metric === 'price'
                    ? 'How often AI mentions quote your real price, by week'
                    : 'Your average rank in AI answers, by week'
              }
              labels={cut(labels)}
              series={series}
              format={unit}
              minZero={metric !== 'rank'}
              height={300}
            />
          ) : (
            <p className="flex h-[300px] items-center justify-center rounded-[8px] bg-black/[0.03] text-[13px] text-ink-muted">
              Pick an assistant above to draw its line.
            </p>
          )}
        </div>
        <div className="flex flex-col lg:border-l lg:border-black/[0.06] lg:pl-5">
          <Stat
            big
            label="Mentioned in"
            value={`${headline.mentions}%`}
            note={`${headline.mentionsGain >= 0 ? '+' : '−'}${Math.abs(headline.mentionsGain)} pts in ${headline.rangeLabel}`}
          />
          <Stat label="Right price" value={`${headline.price}%`} note="of mentions" />
          <Stat label="Avg rank" value={`#${headline.rank}`} note="in answers" />
          <Stat
            label="Answers to fix"
            value={String(headline.toFix)}
            note="wrong price or missing"
            accent={headline.toFix > 0}
          />
        </div>
      </div>
    </Tile>
  )
}
