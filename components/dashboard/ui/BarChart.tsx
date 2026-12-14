'use client'

import { useRef, useState } from 'react'

/**
 * A stacked daily bar chart in plain HTML (reference: the spend-by-team panel). Faint gridlines
 * with y-axis numbers, sparse dates under the bars. Every bar is a button: hover or focus shows
 * the day's numbers, arrow keys move between days, click selects a day. Screen readers also get
 * every value as a table.
 */

export const BLUES = ['#0b5cad', '#1a7fd6', '#4da2df', '#8cc8f2', '#c7e4fa'] as const

export type BarSeries = {
  name: string
  values: number[]
  /** Defaults to the next shade of blue. */
  color?: string
}

/** Extra numbers shown in the tooltip only, such as mismatches that day. */
export type BarExtra = { name: string; values: number[]; accent?: boolean }

/** A shaded range of days with a short label, such as when a price gap was open. */
export type BarBand = { from: number; to: number; label: string }

/** A round step (1, 2, 5 × 10ⁿ) so gridlines land on readable numbers. */
export function niceStep(raw: number): number {
  if (raw <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(raw))
  const f = raw / p
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p
}

export function BarChart({
  labels,
  long = labels,
  series,
  extra = [],
  label,
  unit = '',
  height = 200,
  band,
  selected = null,
  onSelect,
  tickEvery = 7,
  format = (v) => v.toLocaleString('en-US'),
}: {
  /** Short x labels, e.g. "Nov 14". */
  labels: string[]
  /** Long labels for the tooltip and screen readers, e.g. "Sat, Nov 14". */
  long?: string[]
  series: BarSeries[]
  extra?: BarExtra[]
  /** Accessible name and summary of the chart. */
  label: string
  /** Word after the total, e.g. "checks". */
  unit?: string
  height?: number
  band?: BarBand
  selected?: number | null
  onSelect?: (index: number | null) => void
  /** Show every nth date under the bars (the last one is always shown). */
  tickEvery?: number
  format?: (v: number) => string
}) {
  const [active, setActive] = useState<number | null>(null)
  const [focus, setFocus] = useState(labels.length - 1)
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const colors = series.map((s, i) => s.color ?? BLUES[i % BLUES.length]!)
  const totals = labels.map((_, i) => series.reduce((sum, s) => sum + (s.values[i] ?? 0), 0))
  const step = niceStep(Math.max(...totals, 1) / 4)
  const top = Math.max(step, Math.ceil(Math.max(...totals, 1) / step) * step)
  const ticks: number[] = []
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(v)
  const n = labels.length
  const shown = active ?? null

  function move(to: number) {
    const i = Math.max(0, Math.min(n - 1, to))
    setFocus(i)
    setActive(i)
    refs.current[i]?.focus()
  }

  function onKey(e: React.KeyboardEvent, i: number) {
    const next =
      e.key === 'ArrowRight'
        ? i + 1
        : e.key === 'ArrowLeft'
          ? i - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : undefined
    if (next !== undefined) {
      e.preventDefault()
      move(next)
    } else if (e.key === 'Escape' && onSelect) {
      onSelect(null)
    }
  }

  return (
    <figure className="flex flex-col gap-2">
      <div className="flex gap-2">
        {/* Y axis numbers, aligned with the gridlines. */}
        <div aria-hidden className="relative w-8 shrink-0" style={{ height }}>
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-0 -translate-y-1/2 text-[11px] text-ink-muted tabular-nums"
              style={{ top: `${(1 - t / top) * 100}%` }}
            >
              {format(t)}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div role="img" aria-label={label} className="absolute inset-0" style={{ height }}>
            {ticks.map((t) => (
              <span
                key={t}
                className={`absolute inset-x-0 h-px ${t === 0 ? 'bg-black/15' : 'bg-black/[0.06]'}`}
                style={{ top: `${(1 - t / top) * 100}%` }}
              />
            ))}
            {band && (
              <span
                className="absolute top-0 bottom-0 rounded-[4px] bg-accent-soft/70"
                style={{
                  left: `${(band.from / n) * 100}%`,
                  width: `${((band.to - band.from + 1) / n) * 100}%`,
                }}
              >
                <span className="absolute top-1 left-1.5 text-[11px] font-medium text-accent">
                  {band.label}
                </span>
              </span>
            )}
          </div>
          <div
            role="group"
            aria-label={`${label}. Use the arrow keys to move between days.`}
            className="relative flex items-end gap-[3px]"
            style={{ height }}
            onMouseLeave={() => setActive(null)}
          >
            {labels.map((l, i) => {
              const total = totals[i]!
              const isSel = selected === i
              const dim = selected !== null && selected !== undefined && !isSel
              return (
                <button
                  key={l + i}
                  ref={(el) => {
                    refs.current[i] = el
                  }}
                  type="button"
                  tabIndex={i === focus ? 0 : -1}
                  aria-pressed={onSelect ? isSel : undefined}
                  aria-label={`${long[i]}: ${format(total)} ${unit}`.trim()}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => {
                    setFocus(i)
                    setActive(i)
                  }}
                  onBlur={() => setActive(null)}
                  onKeyDown={(e) => onKey(e, i)}
                  onClick={() => onSelect?.(isSel ? null : i)}
                  className={`group relative flex h-full min-w-0 flex-1 cursor-pointer flex-col justify-end rounded-[3px] outline-offset-1 transition-colors ${
                    shown === i || isSel ? 'bg-black/[0.05]' : ''
                  }`}
                >
                  <span
                    className={`flex w-full flex-col-reverse overflow-hidden rounded-t-[3px] transition-opacity ${
                      dim ? 'opacity-35' : ''
                    } ${isSel ? 'ring-2 ring-ink ring-offset-1' : ''}`}
                    style={{ height: `${(total / top) * 100}%` }}
                  >
                    {series.map((s, k) => {
                      const v = s.values[i] ?? 0
                      return v > 0 ? (
                        <span
                          key={s.name}
                          className="block w-full shrink-0"
                          style={{ height: `${(v / total) * 100}%`, background: colors[k] }}
                        />
                      ) : null
                    })}
                  </span>
                </button>
              )
            })}
          </div>
          {shown !== null && (
            <Tooltip
              index={shown}
              n={n}
              title={long[shown]!}
              rows={series.map((s, k) => ({
                name: s.name,
                value: format(s.values[shown] ?? 0),
                color: colors[k]!,
              }))}
              total={`${format(totals[shown]!)}${unit ? ` ${unit}` : ''}`}
              extra={extra.map((x) => ({
                name: x.name,
                value: format(x.values[shown] ?? 0),
                accent: Boolean(x.accent && (x.values[shown] ?? 0) > 0),
              }))}
              hint={onSelect ? (selected === shown ? 'Click to clear' : 'Click to filter') : ''}
            />
          )}
          <div aria-hidden className="mt-1.5 flex gap-[3px]">
            {labels.map((l, i) => (
              <span
                key={l + i}
                className="relative h-4 min-w-0 flex-1 text-[11px] whitespace-nowrap text-ink-muted"
              >
                {(i % tickEvery === 0 || i === n - 1) && (
                  <span
                    className={`absolute top-0 ${
                      i === n - 1 ? 'right-0' : i === 0 ? 'left-0' : 'left-1/2 -translate-x-1/2'
                    } ${selected === i ? 'font-medium text-ink' : ''}`}
                  >
                    {l}
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      </div>
      {series.length > 1 && (
        <figcaption className="flex flex-wrap gap-x-4 gap-y-1 pl-10 text-[12px] text-ink-soft">
          {series.map((s, k) => (
            <span key={s.name} className="flex items-center gap-1.5">
              <span
                aria-hidden
                className="h-2 w-2 rounded-[2px]"
                style={{ background: colors[k] }}
              />
              {s.name}
            </span>
          ))}
        </figcaption>
      )}
      <table className="sr-only">
        <caption>{label}</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            {series.map((s) => (
              <th key={s.name} scope="col">
                {s.name}
              </th>
            ))}
            {series.length > 1 && <th scope="col">Total</th>}
            {extra.map((x) => (
              <th key={x.name} scope="col">
                {x.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {labels.map((l, i) => (
            <tr key={l + i}>
              <th scope="row">{long[i]}</th>
              {series.map((s) => (
                <td key={s.name}>{format(s.values[i] ?? 0)}</td>
              ))}
              {series.length > 1 && <td>{format(totals[i]!)}</td>}
              {extra.map((x) => (
                <td key={x.name}>{format(x.values[i] ?? 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

type Row = { name: string; value: string; color?: string; accent?: boolean }

/** The floating card for one day (or one point), kept inside the chart's edges. */
export function Tooltip({
  index,
  n,
  title,
  rows,
  total,
  extra = [],
  hint,
  leftPct,
}: {
  index: number
  n: number
  title: string
  rows: Row[]
  total?: string
  extra?: Row[]
  hint?: string
  /** Horizontal position in percent; defaults to the centre of bar `index` of `n`. */
  leftPct?: number
}) {
  const left = leftPct ?? ((index + 0.5) / n) * 100
  const side =
    left < 22 ? 'translate-x-3' : left > 78 ? '-translate-x-[calc(100%+12px)]' : '-translate-x-1/2'

  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute top-0 z-20 w-[200px] rounded-[8px] border border-black/[0.08] bg-white px-3 py-2.5 text-[12px] shadow-[0_8px_28px_rgba(15,30,60,.16)] ${side}`}
      style={{ left: `${left}%` }}
    >
      <p className="mb-1.5 font-medium text-ink">{title}</p>
      <ul className="flex flex-col gap-1">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-1.5 truncate text-ink-soft">
              {r.color && (
                <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: r.color }} />
              )}
              {r.name}
            </span>
            <span className="shrink-0 font-mono whitespace-nowrap text-ink tabular-nums">
              {r.value}
            </span>
          </li>
        ))}
      </ul>
      {(total || extra.length > 0) && (
        <ul className="mt-1.5 flex flex-col gap-1 border-t border-black/[0.06] pt-1.5">
          {total && (
            <li className="flex justify-between gap-3 font-medium text-ink">
              <span>Total</span>
              <span className="font-mono tabular-nums">{total}</span>
            </li>
          )}
          {extra.map((r) => (
            <li
              key={r.name}
              className={`flex justify-between gap-3 ${r.accent ? 'font-medium text-accent' : 'text-ink-soft'}`}
            >
              <span>{r.name}</span>
              <span className="font-mono tabular-nums">{r.value}</span>
            </li>
          ))}
        </ul>
      )}
      {hint && <p className="mt-1.5 text-[11px] text-ink-muted">{hint}</p>}
    </div>
  )
}
