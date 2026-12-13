'use client'

import { ArrowRight, Check, Clock, X } from 'lucide-react'
import Link from 'next/link'

import { PixelField } from '@/components/landing/PixelField'
import type { Platform } from '@/lib/onboarding/platforms'
import { upsertConnection, type Connection } from '@/lib/onboarding/workspace'

import { connectHref } from './platformCopy'
import { CheckList, DemoChip, PALETTES, PlatformMark } from './parts'

const EYEBROW: Record<Platform['kind'], string> = {
  store: 'Store platform',
  source: 'Optional · code',
  public: 'No account needed',
}

/** A "ways in" card for one platform: dotted gray at rest, its colored pixel field on hover. */
export function PlatformCard({
  platform,
  connection,
}: {
  platform: Platform
  connection?: Connection
}) {
  const p = platform
  const status = connection?.status
  const href = connectHref(p)
  const external = Boolean(p.connectUrl)
  const action =
    status === 'expired'
      ? 'Reconnect'
      : status === 'cancelled' || status === 'failed'
        ? 'Try again'
        : p.kind === 'public'
          ? 'Add URL'
          : 'Connect'
  const pill = (
    <>
      {action}
      <ArrowRight aria-hidden="true" className="h-4 w-4" />
    </>
  )
  const pillClass = `pill pill-sm ${status === 'expired' ? 'pill-primary' : 'pill-secondary'}`
  const hoverText = 'transition-colors duration-300 group-hover:text-white'

  return (
    <article
      aria-labelledby={`platform-${p.id}`}
      className="group relative flex min-h-[440px] flex-col overflow-hidden border border-[#e5e5e5] bg-[#f6f6f6] bg-dots-soft"
    >
      <span className="absolute inset-0 opacity-0 transition-opacity duration-300 group-focus-within:opacity-100 group-hover:opacity-100">
        <PixelField palette={PALETTES[p.id]} seed={p.name.length + 3} density={1.4} />
      </span>
      <div className="relative flex h-full flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-3">
          <PlatformMark id={p.id} />
          {status === 'connected' ? (
            <span className="flex items-center gap-1 rounded-full bg-pass-soft px-2.5 py-1 text-[12px] font-medium text-pass">
              <Check aria-hidden="true" className="h-3.5 w-3.5" />
              Connected
            </span>
          ) : status === 'expired' ? (
            <span className="flex items-center gap-1 rounded-full bg-blocked-soft px-2.5 py-1 text-[12px] font-medium text-blocked">
              <Clock aria-hidden="true" className="h-3.5 w-3.5" />
              Expired
            </span>
          ) : (
            <DemoChip />
          )}
        </div>
        <span
          className={`mt-6 font-mono text-[11px] tracking-[0.08em] text-ink-muted uppercase ${hoverText} group-hover:text-white/80`}
        >
          {EYEBROW[p.kind]}
        </span>
        <h2
          id={`platform-${p.id}`}
          className={`mt-1 text-[24px] font-medium tracking-[-0.03em] text-ink ${hoverText}`}
        >
          {p.name}
        </h2>
        <p className={`mt-2 text-[14px] leading-[20px] text-ink-soft ${hoverText}`}>{p.tagline}</p>

        <div className={`mt-4 text-[13px] leading-[19px] text-ink-soft ${hoverText}`}>
          <span className="mb-1.5 block font-mono text-[11px] tracking-[0.08em] uppercase">
            Parity would read
          </span>
          <CheckList items={p.reads} />
        </div>
        <div
          className={`mt-4 border-t border-[#e5e5e5] pt-4 text-[13px] leading-[19px] text-ink-muted group-hover:border-white/30 ${hoverText} group-hover:text-white/85`}
        >
          <span className="mb-1.5 block font-mono text-[11px] tracking-[0.08em] uppercase">
            Limits
          </span>
          <ul className="flex flex-col gap-1">
            {p.limits.map((l) => (
              <li key={l} className="flex items-start gap-2">
                <X aria-hidden="true" className="mt-[3px] h-3.5 w-3.5 shrink-0" />
                {l}
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-auto flex flex-col gap-2 pt-6">
          {status === 'connected' && connection ? (
            <div className="flex flex-col gap-2 rounded-[14px] border border-line bg-white px-3 py-2.5 text-[13px]">
              <span
                className="truncate font-mono text-[12px] text-ink"
                title={connection.displayName}
              >
                {connection.displayName}
              </span>
              <span className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  href={`/connect/${p.id}`}
                  className="font-medium text-accent hover:underline"
                  aria-label={`Manage ${p.name} connection`}
                >
                  Manage
                </Link>
                <button
                  type="button"
                  onClick={() => upsertConnection({ ...connection, status: 'expired' })}
                  className="text-[12px] text-ink-muted underline decoration-dotted underline-offset-2 hover:text-ink"
                >
                  Simulate an expired connection
                </button>
              </span>
            </div>
          ) : (
            <>
              {status === 'expired' && connection && (
                <span className={`text-[12px] text-ink-muted ${hoverText}`}>
                  Access to {connection.displayName} expired. Parity stopped reading.
                </span>
              )}
              {(status === 'cancelled' || status === 'failed') && (
                <span className={`text-[12px] text-ink-muted ${hoverText}`}>
                  {status === 'cancelled' ? 'Last try was cancelled.' : 'Last try failed.'}
                </span>
              )}
              {external ? (
                <a
                  href={href}
                  className={`${pillClass} self-start`}
                  aria-label={`${action} ${p.name}`}
                >
                  {pill}
                </a>
              ) : (
                <Link
                  href={href}
                  className={`${pillClass} self-start`}
                  aria-label={`${action} ${p.name}`}
                >
                  {pill}
                </Link>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  )
}
