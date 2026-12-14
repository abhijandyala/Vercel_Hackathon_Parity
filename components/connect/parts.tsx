'use client'

import { Check, Globe, X } from 'lucide-react'
import Link from 'next/link'
import { useSyncExternalStore } from 'react'

import { BRAND_PATHS } from '@/components/landing/brands'
import type { PlatformId } from '@/lib/onboarding/workspace'

const MARK_COLOR: Record<Exclude<PlatformId, 'public_url'>, string> = {
  shopify: '#5e8e3e',
  wix: '#000000',
  squarespace: '#000000',
  github: '#181717',
}

/**
 * The platform's logo (Simple Icons, CC0) in its own color, or a globe for a public URL.
 * Used only to name the platform; none is a partner.
 */
export function PlatformMark({ id, className = '' }: { id: PlatformId; className?: string }) {
  const box = `flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] border border-black/[0.06] bg-white ${className}`

  return (
    <span className={box}>
      {id === 'public_url' ? (
        <Globe aria-hidden="true" className="h-6 w-6 text-ink" />
      ) : (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7" fill={MARK_COLOR[id]}>
          <path d={BRAND_PATHS[id]} />
        </svg>
      )}
    </span>
  )
}

const noop = () => () => {}

/** False during server render and hydration, true after: avoids judging an empty workspace too early. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  )
}

/** Shown instead of redirecting when nobody has signed up yet. */
export function NoAccountNote() {
  return (
    <div
      role="note"
      className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-line bg-white px-4 py-3 text-[14px] text-ink-soft"
    >
      No account in this browser yet.
      <Link href="/signup" className="pill pill-sm pill-secondary">
        Go to sign up
      </Link>
    </div>
  )
}

/** A list with a check before each line. */
export function CheckList({ items, className = '' }: { items: string[]; className?: string }) {
  return (
    <ul className={`flex flex-col gap-1.5 ${className}`}>
      {items.map((r) => (
        <li key={r} className="flex items-start gap-2">
          <Check aria-hidden="true" className="mt-[3px] h-3.5 w-3.5 shrink-0" />
          {r}
        </li>
      ))}
    </ul>
  )
}

/** A list with an x before each line: what Parity never does. */
export function NeverList({ items, className = '' }: { items: string[]; className?: string }) {
  return (
    <ul className={`flex flex-col gap-1.5 ${className}`}>
      {items.map((r) => (
        <li key={r} className="flex items-start gap-2">
          <X aria-hidden="true" className="mt-[3px] h-3.5 w-3.5 shrink-0 text-ink-muted" />
          {r}
        </li>
      ))}
    </ul>
  )
}
