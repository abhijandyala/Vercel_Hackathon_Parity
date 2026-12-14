'use client'

import { Check, Clock } from 'lucide-react'
import Link from 'next/link'

import { PixelField, type Palette } from '@/components/landing/PixelField'

import type { Platform } from '@/lib/onboarding/platforms'
import type { Connection } from '@/lib/onboarding/workspace'

import { connectHref } from './platformCopy'

/** Each store card's art: the landing page's pixel clouds in the platform's own colors. */
const ART: Partial<Record<Platform['id'], Palette>> = {
  shopify: { base: '#5e8e3e', light: ['#c9e2b3', '#b4d79a'], mid: ['#95bf47', '#4f7a32'] },
  wix: { base: '#1d4ed8', light: ['#bcd0fb', '#a2bdf7'], mid: ['#6f97f0', '#2f5fd8'] },
  squarespace: { base: '#2a2f36', light: ['#c9ced4', '#b3b9c1'], mid: ['#7d8590', '#4a525c'] },
}
import { PlatformMark } from './parts'

/**
 * One platform on the chooser: logo, name, one line and its button. Once connected, the store
 * name replaces the line and links to the platform's page. `compact` lays it out in one row.
 */
export function PlatformCard({
  platform: p,
  connection,
  compact = false,
}: {
  platform: Platform
  connection?: Connection
  compact?: boolean
}) {
  const status = connection?.status
  const connected = status === 'connected' && connection
  const action =
    status === 'expired'
      ? 'Reconnect'
      : status === 'cancelled' || status === 'failed'
        ? 'Try again'
        : p.kind === 'public'
          ? 'Add URL'
          : 'Connect'
  const pill = `pill pill-sm ${status === 'expired' ? 'pill-primary' : 'pill-secondary'} shrink-0 ${compact ? '' : 'self-start'}`
  const label = `${action} ${p.name}`

  const badge =
    status === 'connected' ? (
      <span className="flex items-center gap-1 rounded-full bg-pass-soft px-2.5 py-1 text-[12px] font-medium text-pass">
        <Check aria-hidden="true" className="h-3.5 w-3.5" />
        Connected
      </span>
    ) : status === 'expired' ? (
      <span className="flex items-center gap-1 rounded-full bg-blocked-soft px-2.5 py-1 text-[12px] font-medium text-blocked">
        <Clock aria-hidden="true" className="h-3.5 w-3.5" />
        Expired
      </span>
    ) : null

  const body = (
    <div className="flex min-w-0 flex-col gap-1">
      <h2
        id={`platform-${p.id}`}
        className={`font-medium tracking-[-0.02em] text-ink ${compact ? 'text-[17px]' : 'text-[20px] lg:text-[26px]'}`}
      >
        {p.name}
      </h2>
      {connected ? (
        <Link
          href={`/connect/${p.id}`}
          aria-label={`Manage ${p.name} connection`}
          title={connected.displayName}
          className="truncate font-mono text-[13px] text-ink-soft hover:text-accent hover:underline"
        >
          {connected.displayName}
        </Link>
      ) : (
        <p className="text-[14px] leading-[20px] text-ink-muted">{p.tagline}</p>
      )}
    </div>
  )

  const button = connected ? null : p.connectUrl ? (
    <a href={connectHref(p)} aria-label={label} className={pill}>
      {action}
    </a>
  ) : (
    <Link href={connectHref(p)} aria-label={label} className={pill}>
      {action}
    </Link>
  )

  return (
    <article
      aria-labelledby={`platform-${p.id}`}
      className={`flex h-full rounded-[10px] border border-line bg-white transition-[border-color,box-shadow] duration-200 hover:border-[#c8c8c8] hover:shadow-[0_4px_14px_rgba(0,0,0,.06)] ${
        compact ? 'items-center gap-4 p-4' : 'flex-col gap-5 p-3 pb-6 lg:pb-7'
      }`}
    >
      {compact ? (
        <>
          <PlatformMark id={p.id} />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            {body}
            {badge && <div className="self-start">{badge}</div>}
          </div>
          {button}
        </>
      ) : (
        <>
          <div className="relative flex min-h-[140px] flex-1 items-start justify-between overflow-hidden rounded-[8px] bg-[#f6f6f6] p-4">
            {ART[p.id] && <PixelField palette={ART[p.id]} seed={p.id.length * 7} density={1.2} />}
            <PlatformMark
              id={p.id}
              className="relative shadow-[0_6px_16px_rgba(0,0,0,.12)] lg:h-16 lg:w-16 [&_svg]:lg:h-9 [&_svg]:lg:w-9"
            />
            {badge && <div className="relative">{badge}</div>}
          </div>
          <div className="flex flex-col gap-4 px-3 lg:px-4">
            {body}
            {button && <div>{button}</div>}
          </div>
        </>
      )}
    </article>
  )
}
