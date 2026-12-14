'use client'

import { useId, useRef, useState } from 'react'

import { niceStep, Tooltip } from './BarChart'

/**
 * A smooth line/area chart in plain SVG (monotone curves, so lines never overshoot the data).
 * Built for few points (checks, weeks). Hover or focus it (arrow keys move) to read every
 * series at one point. Every point is also given as text for screen readers.
 */

export type Series = {
  name: string
  /** One value per x label; null leaves a gap. */
  values: (number | null)[]
  tone: 'blue' | 'ink' | 'muted'
  /** Dashed line, no fill: for targets such as the "should be" price. */
  dashed?: boolean
  /** Soft area under the line. */
  fill?: boolean
  /** Optional line color (any CSS color); overrides `tone`. */
  color?: string
}

const STROKE = { blue: '#0879cf', ink: '#0f0f0f', muted: '#9aa3ad' } as const

const strokeOf = (s: Series) => s.color ?? STROKE[s.tone]

type Pt = { x: number; y: number }

/** Monotone cubic (Fritsch–Carlson) tangents: the curve never overshoots the data. */
function tangents(pts: Pt[]): number[] {
  const n = pts.length
  if (n < 2) return pts.map(() => 0)
  const m: number[] = []
  for (let i = 0; i < n - 1; i++) {
    m.push((pts[i + 1]!.y - pts[i]!.y) / (pts[i + 1]!.x - pts[i]!.x))
  }
  const t: number[] = [m[0]!]
  for (let i = 1; i < n - 1; i++) {
    t.push(m[i - 1]! * m[i]! <= 0 ? 0 : (m[i - 1]! + m[i]!) / 2)
  }
  t.push(m[n - 2]!)

  return t
}

/** The smooth path through the points. */
function smoothPath(pts: Pt[]): string {
  if (pts.length === 0) return ''
  if (pts.length === 1) return `M${pts[0]!.x},${pts[0]!.y}`
  const t = tangents(pts)
  let d = `M${pts[0]!.x},${pts[0]!.y}`
  for (let i = 0; i < pts.length - 1; i++) {
    const h = (pts[i + 1]!.x - pts[i]!.x) / 3
    d += ` C${pts[i]!.x + h},${pts[i]!.y + t[i]! * h} ${pts[i + 1]!.x - h},${pts[i + 1]!.y - t[i + 1]! * h} ${pts[i + 1]!.x},${pts[i + 1]!.y}`
  }

  return d
}

/** The curve's height at any x (Hermite form of the same spline), or undefined off its ends. */
function curveAt(pts: Pt[], t: number[], x: number): number | undefined {
  if (pts.length === 0 || x < pts[0]!.x - 0.01 || x > pts.at(-1)!.x + 0.01) return undefined
  if (pts.length === 1) return pts[0]!.y
  let i = 0
  while (i < pts.length - 2 && x > pts[i + 1]!.x) i++
  const a = pts[i]!
  const b = pts[i + 1]!
  const dx = b.x - a.x
  const u = Math.min(1, Math.max(0, (x - a.x) / dx))
  const u2 = u * u
  const u3 = u2 * u

  return (
    (2 * u3 - 3 * u2 + 1) * a.y +
    (u3 - 2 * u2 + u) * dx * t[i]! +
    (-2 * u3 + 3 * u2) * b.y +
    (u3 - u2) * dx * t[i + 1]!
  )
}

/** Spacing of the micro dots along each line, in chart units. */
const DOT_STEP = 7

export function SmoothChart({
  labels,
  series,
  format = (v) => String(v),
  tickFormat = format,
  height = 220,
  label,
  minZero = false,
}: {
  labels: string[]
  series: Series[]
  format?: (v: number) => string
  /** Y-axis numbers; defaults to `format`. */
  tickFormat?: (v: number) => string
  height?: number
  /** Accessible name of the chart. */
  label: string
  minZero?: boolean
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const [active, setActive] = useState<number | null>(null)
  // The pointer's x in chart units: the crosshair glides with it between points.
  const [hoverX, setHoverX] = useState<number | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const W = 640
  const H = height
  const pad = { top: 12, right: 16, bottom: 28, left: 56 }
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null))
  let lo = Math.min(...all)
  let hi = Math.max(...all)
  if (minZero) lo = Math.min(0, lo)
  if (lo === hi) {
    lo -= 1
    hi += 1
  }
  const step = niceStep((hi - lo) / 3)
  lo = minZero && lo >= 0 ? 0 : Math.floor((lo - step * 0.25) / step) * step
  hi = Math.ceil((hi + step * 0.25) / step) * step
  const ticks: number[] = []
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Number(v.toFixed(6)))
  const n = labels.length
  const x = (i: number) =>
    n === 1 ? (pad.left + W - pad.right) / 2 : pad.left + (i * (W - pad.left - pad.right)) / (n - 1)
  const y = (v: number) => pad.top + ((hi - v) / (hi - lo)) * (H - pad.top - pad.bottom)
  const base = H - pad.bottom
  const slot = n > 1 ? (W - pad.left - pad.right) / (n - 1) : W - pad.left - pad.right
  // In-between values are rounded to the data's own precision (at most 2 decimals), so a
  // tooltip never shows "18.559189997898685%".
  const decimals = Math.min(
    2,
    Math.max(0, ...all.map((v) => (String(v).split('.')[1] ?? '').length)),
  )
  const value = (py: number) =>
    Number((hi - ((py - pad.top) / (H - pad.top - pad.bottom)) * (hi - lo)).toFixed(decimals))

  const lines = series.map((s) => {
    const pts = s.values
      .map((v, j) => (v === null ? null : { x: x(j), y: y(v) }))
      .filter((p): p is Pt => p !== null)
    const t = tangents(pts)
    // Tons of tiny dots along the line, so the trend reads point by point between the data.
    const dots: Pt[] = []
    if (!s.dashed && pts.length > 1) {
      for (let px = pts[0]!.x; px <= pts.at(-1)!.x + 0.01; px += DOT_STEP) {
        const py = curveAt(pts, t, px)
        if (py !== undefined) dots.push({ x: px, y: py })
      }
    }
    return { pts, t, dots }
  })

  // Where the crosshair sits: the pointer, or the focused point when using the keyboard.
  const cursorX = hoverX ?? (active !== null ? x(active) : null)
  const nearest =
    cursorX === null ? null : Math.max(0, Math.min(n - 1, Math.round((cursorX - pad.left) / slot)))
  const between =
    cursorX !== null && nearest !== null && Math.abs(cursorX - x(nearest)) > slot * 0.12

  function onMove(e: React.MouseEvent) {
    const box = svgRef.current?.getBoundingClientRect()
    if (!box) return
    const px = ((e.clientX - box.left) / box.width) * W
    setHoverX(Math.max(x(0), Math.min(x(n - 1), px)))
    setActive(null)
  }

  function onKey(e: React.KeyboardEvent) {
    const cur = active ?? -1
    const next =
      e.key === 'ArrowRight'
        ? Math.min(n - 1, cur + 1)
        : e.key === 'ArrowLeft'
          ? Math.max(0, cur < 0 ? n - 1 : cur - 1)
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : undefined
    if (next !== undefined) {
      e.preventDefault()
      setHoverX(null)
      setActive(next)
    }
  }

  return (
    <figure className="flex flex-col gap-2">
      <div
        tabIndex={0}
        role="group"
        aria-label={`${label}. Use the arrow keys to read each point.`}
        onKeyDown={onKey}
        onFocus={() => setActive((a) => a ?? n - 1)}
        onBlur={() => setActive(null)}
        onMouseLeave={() => {
          setActive(null)
          setHoverX(null)
        }}
        className="relative rounded-[6px] outline-offset-2"
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={label}
          className="h-auto w-full overflow-visible"
        >
          <defs>
            {series.map((s, i) => (
              <linearGradient key={s.name} id={`${uid}-fill-${i}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={strokeOf(s)} stopOpacity="0.2" />
                <stop offset="100%" stopColor={strokeOf(s)} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={pad.left}
                x2={W - pad.right}
                y1={y(t)}
                y2={y(t)}
                stroke="#000"
                strokeOpacity={t === ticks[0] ? 0.12 : 0.06}
              />
              <text
                x={pad.left - 8}
                y={y(t) + 4}
                textAnchor="end"
                className="fill-ink-muted text-[11px] tabular-nums"
              >
                {tickFormat(t)}
              </text>
            </g>
          ))}
          {cursorX !== null && (
            <line
              x1={cursorX}
              x2={cursorX}
              y1={pad.top}
              y2={base}
              stroke="#0f0f0f"
              strokeOpacity="0.25"
              strokeDasharray="3 3"
            />
          )}
          {series.map((s, i) => {
            const { pts, t, dots } = lines[i]!
            const d = smoothPath(pts)
            const at = cursorX === null ? undefined : curveAt(pts, t, cursorX)
            return (
              <g key={s.name}>
                {s.fill && pts.length > 1 && (
                  <path
                    d={`${d} L${pts.at(-1)!.x},${base} L${pts[0]!.x},${base} Z`}
                    fill={`url(#${uid}-fill-${i})`}
                  />
                )}
                <path
                  d={d}
                  fill="none"
                  stroke={strokeOf(s)}
                  strokeWidth={s.dashed ? 1.5 : 1.25}
                  strokeOpacity={s.dashed ? 1 : 0.35}
                  strokeDasharray={s.dashed ? '6 6' : undefined}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {dots.map((p, k) => {
                  // Dots near the pointer swell and brighten, so the eye follows it smoothly.
                  const near = cursorX === null ? 0 : Math.max(0, 1 - Math.abs(p.x - cursorX) / 60)
                  return (
                    <circle
                      key={k}
                      cx={p.x}
                      cy={p.y}
                      r={1.4 + near * 1.6}
                      fill={strokeOf(s)}
                      fillOpacity={0.55 + near * 0.45}
                    />
                  )
                })}
                {s.values.map((v, j) =>
                  v === null || s.dashed ? null : (
                    <circle
                      key={j}
                      cx={x(j)}
                      cy={y(v)}
                      r={nearest === j && !between ? 4.5 : 3}
                      fill="#fff"
                      stroke={strokeOf(s)}
                      strokeWidth={1.75}
                    />
                  ),
                )}
                {at !== undefined && (
                  <circle
                    cx={cursorX!}
                    cy={at}
                    r={5}
                    fill={strokeOf(s)}
                    stroke="#fff"
                    strokeWidth={2}
                  />
                )}
              </g>
            )
          })}
          {labels.map((l, i) => (
            <text
              key={l + i}
              x={x(i)}
              y={H - 8}
              textAnchor={n > 1 && i === 0 ? 'start' : n > 1 && i === n - 1 ? 'end' : 'middle'}
              className={`text-[11px] ${active === i ? 'fill-ink font-medium' : 'fill-ink-muted'}`}
            >
              {l}
            </text>
          ))}
          <rect
            x={pad.left}
            y={0}
            width={W - pad.left - pad.right}
            height={H}
            fill="transparent"
            onMouseMove={onMove}
          />
        </svg>
        {cursorX !== null && nearest !== null && (
          <Tooltip
            index={nearest}
            n={n}
            leftPct={(cursorX / W) * 100}
            title={
              between
                ? `${labels[cursorX < x(nearest) ? nearest - 1 : nearest]} → ${labels[cursorX < x(nearest) ? nearest : nearest + 1]}`
                : labels[nearest]!
            }
            rows={series.map((s, i) => {
              const at = curveAt(lines[i]!.pts, lines[i]!.t, cursorX)
              const exact = !between ? s.values[nearest] : undefined
              return {
                name: s.name,
                value:
                  exact !== undefined
                    ? exact === null
                      ? '—'
                      : format(exact)
                    : at === undefined
                      ? '—'
                      : `~${format(value(at))}`,
                color: strokeOf(s),
              }
            })}
          />
        )}
      </div>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 pl-1 text-[12px] text-ink-soft">
        {series.map((s) => (
          <span key={s.name} className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="h-[3px] w-4 rounded-full"
              style={{
                background: s.dashed
                  ? `repeating-linear-gradient(90deg, ${strokeOf(s)} 0 4px, transparent 4px 7px)`
                  : strokeOf(s),
              }}
            />
            {s.name}
          </span>
        ))}
      </figcaption>
      <table className="sr-only">
        <caption>{label}</caption>
        <thead>
          <tr>
            <th scope="col">Point</th>
            {series.map((s) => (
              <th key={s.name} scope="col">
                {s.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {labels.map((l, i) => (
            <tr key={l + i}>
              <th scope="row">{l}</th>
              {series.map((s) => (
                <td key={s.name}>{s.values[i] === null ? '—' : format(s.values[i]!)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
