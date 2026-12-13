import type { LucideIcon } from 'lucide-react'

export const CARD =
  'rounded-[24px] border border-black/[0.06] bg-white shadow-[0_1px_2px_rgba(0,0,0,.03),0_18px_44px_rgba(0,0,0,.07)]'

export const INPUT =
  'h-11 w-full rounded-[18px] border border-black/[0.06] bg-white px-3 text-[15px] text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none'

/** A small mono label, the landing page's chip. */
export function Chip({
  children,
  dashed = false,
  className = '',
}: {
  children: React.ReactNode
  dashed?: boolean
  className?: string
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[6px] px-2 py-1 font-mono text-[11px] tracking-[0.06em] uppercase ${
        dashed
          ? 'border border-dashed border-ink-muted bg-white text-ink-muted'
          : 'bg-[#f3f3f3] text-ink-soft'
      } ${className}`}
    >
      {children}
    </span>
  )
}

/** A screen-level note with one or two ways forward, styled like the dashboard's empty states. */
export function NotePanel({
  icon: Icon,
  title,
  body,
  children,
}: {
  icon: LucideIcon
  title: string
  body: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <section className={`bg-dots-soft flex flex-col items-start gap-4 p-8 ${CARD}`}>
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#eef5fc] text-accent">
        <Icon aria-hidden="true" className="h-5 w-5" />
      </span>
      <div className="flex max-w-[560px] flex-col gap-1.5">
        <h2 className="text-[20px] font-medium tracking-[-0.015em] text-ink">{title}</h2>
        <div className="text-[15px] leading-[22px] text-ink-muted">{body}</div>
      </div>
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </section>
  )
}
