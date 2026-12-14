import { InfoTip } from '../ui/InfoTip'

export type Kpi = {
  label: string
  value: React.ReactNode
  note?: string
  /** One plain sentence explaining the number. */
  info?: string
  /** Blue: only for the number that needs attention. */
  accent?: boolean
}

/** A row of small numbers split by thin dividers (reference: the KPI strip above a chart). */
export function KpiStrip({ items, label = 'Key numbers' }: { items: Kpi[]; label?: string }) {
  return (
    <ul
      aria-label={label}
      className="grid grid-cols-2 border-y border-black/[0.06] sm:grid-cols-4 [&>li]:border-black/[0.06] [&>li:not(:first-child)]:sm:border-l"
    >
      {items.map((k) => (
        <li key={k.label} className="flex min-w-0 flex-col gap-1 px-4 py-3 first:pl-0">
          <span className="flex items-center gap-1.5 text-[13px] text-ink-muted">
            {k.label}
            {k.info && <InfoTip text={k.info} label={`About ${k.label.toLowerCase()}`} />}
          </span>
          <span
            className={`text-[26px] leading-none font-medium tracking-[-0.025em] tabular-nums ${
              k.accent ? 'text-accent' : 'text-ink'
            }`}
          >
            {k.value}
          </span>
          {k.note && <span className="truncate text-[12px] text-ink-muted">{k.note}</span>}
        </li>
      ))}
    </ul>
  )
}
