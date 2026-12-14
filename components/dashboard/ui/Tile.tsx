import Link from 'next/link'

import { PixelField } from '@/components/landing/PixelField'

import { InfoTip } from './InfoTip'

/**
 * The dashboard's one card (reference: big soft tiles, few words, one "View all"). White glass
 * on the dashboard's tinted background; `tone="blue"` is the single highlighted tile per page,
 * drawn with the landing page's pixel clouds. Corners stay sharp (10px).
 */
export function Tile({
  title,
  info,
  href,
  hrefLabel = 'View all',
  tone = 'white',
  className = '',
  children,
}: {
  title?: React.ReactNode
  /** One plain sentence explaining the tile, behind a small "?". */
  info?: string
  href?: string
  hrefLabel?: string
  tone?: 'white' | 'blue'
  className?: string
  children: React.ReactNode
}) {
  const blue = tone === 'blue'

  return (
    <section
      className={`relative flex flex-col gap-3 rounded-[10px] p-5 ${
        blue
          ? 'overflow-hidden bg-accent text-white shadow-[0_18px_40px_rgba(8,121,207,.28)]'
          : 'border border-white/80 bg-white/80 text-ink shadow-[0_1px_2px_rgba(0,0,0,.03),0_16px_40px_rgba(30,60,120,.08)] backdrop-blur-xl'
      } ${className}`}
    >
      {blue && <PixelField seed={23} density={1.1} />}
      {(title || href) && (
        <header className="relative flex items-start justify-between gap-3">
          {title && (
            <h2 className="flex items-center gap-2 text-[15px] leading-[1.3] font-medium tracking-[-0.01em]">
              {title}
              {info && <InfoTip text={info} />}
            </h2>
          )}
          {href && (
            <Link
              href={href}
              className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${
                blue
                  ? 'bg-white/20 text-white backdrop-blur hover:bg-white/30'
                  : 'bg-white text-ink shadow-[0_1px_3px_rgba(0,0,0,.08)] hover:bg-accent-soft'
              }`}
            >
              {hrefLabel}
            </Link>
          )}
        </header>
      )}
      <div className="relative flex flex-1 flex-col">{children}</div>
    </section>
  )
}

/** A black icon circle (reference: the round dark icons beside big numbers). */
export function IconDot({
  icon: Icon,
  tone = 'ink',
}: {
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
  tone?: 'ink' | 'blue' | 'white'
}) {
  const color =
    tone === 'blue'
      ? 'bg-accent text-white'
      : tone === 'white'
        ? 'bg-white text-accent'
        : 'bg-ink text-white'

  return (
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${color}`}>
      <Icon aria-hidden className="h-4 w-4" />
    </span>
  )
}

/**
 * One number that answers one question (reference: "345 Live Moments"). Label top-left, icon
 * bottom-left, the number big at the bottom-right. `accent` turns the number blue: use it only
 * for the number that needs attention.
 */
export function BigStat({
  label,
  value,
  note,
  info,
  icon,
  accent = false,
  href,
}: {
  label: string
  info?: string
  value: React.ReactNode
  note?: string
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
  accent?: boolean
  href?: string
}) {
  return (
    <Tile title={label} info={info} href={href} className="min-h-[150px]">
      <div className="mt-auto flex items-end justify-between gap-4">
        <IconDot icon={icon} tone={accent ? 'blue' : 'ink'} />
        <div className="flex flex-col items-end gap-1 text-right">
          <span
            className={`text-[clamp(28px,2.2vw,36px)] leading-none font-medium tracking-[-0.035em] tabular-nums ${
              accent ? 'text-accent' : 'text-ink'
            }`}
          >
            {value}
          </span>
          {note && <span className="text-[12px] text-ink-muted">{note}</span>}
        </div>
      </div>
    </Tile>
  )
}
