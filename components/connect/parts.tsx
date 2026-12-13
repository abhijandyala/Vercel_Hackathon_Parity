'use client'

import { Check, Globe } from 'lucide-react'
import Link from 'next/link'
import { useSyncExternalStore } from 'react'

import { BRAND_PATHS } from '@/components/landing/brands'
import type { Palette } from '@/components/landing/PixelField'
import type { PlatformId } from '@/lib/onboarding/workspace'

/** Hover fills for the platform cards, in the landing page's "ways in" palettes. */
export const PALETTES: Record<PlatformId, Palette> = {
  shopify: { base: '#28d05a', light: ['#a4efbd', '#8be8ac'], mid: ['#77e9a0', '#1fae4a'] },
  wix: { base: '#317bc1', light: ['#a5cdf2', '#7dccf0'], mid: ['#72aeea', '#3666ae'] },
  squarespace: { base: '#3f4752', light: ['#b9c2cc', '#a3adb9'], mid: ['#7d8894', '#56606c'] },
  github: { base: '#6b25c4', light: ['#c7a6f3', '#b58ff0'], mid: ['#a274ea', '#842ade'] },
  public_url: { base: '#c85423', light: ['#f0bea6', '#ecad8f'], mid: ['#e49c78', '#d86012'] },
}

const LETTERS: Partial<Record<PlatformId, string>> = { wix: 'W', squarespace: 'S' }

/**
 * The platform's mark: Simple Icons (CC0) where we have the path, a plain letter otherwise.
 * Used only to name the platform; none is a partner.
 */
export function PlatformMark({ id, className = '' }: { id: PlatformId; className?: string }) {
  const box = `flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border border-[#e5e5e5] bg-white text-ink ${className}`
  if (id === 'shopify' || id === 'github') {
    return (
      <span className={box}>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <path d={BRAND_PATHS[id]} />
        </svg>
      </span>
    )
  }
  if (id === 'public_url') {
    return (
      <span className={box}>
        <Globe aria-hidden="true" className="h-5 w-5" />
      </span>
    )
  }

  return (
    <span className={box}>
      <span aria-hidden="true" className="font-mono text-[18px] font-semibold">
        {LETTERS[id]}
      </span>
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
      className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-line bg-white px-5 py-4 text-[14px] text-ink-soft"
    >
      <span>
        No account in this browser yet. Create one first, or try Parity as a guest, so your
        connections have somewhere to live.
      </span>
      <Link href="/signup" className="pill pill-sm pill-secondary">
        Go to sign up
      </Link>
    </div>
  )
}

export function DemoChip({ className = '' }: { className?: string }) {
  return (
    <span
      className={`rounded-[6px] border border-dashed border-ink-muted bg-white px-1.5 py-0.5 font-mono text-[10px] tracking-[0.06em] text-ink-muted uppercase ${className}`}
    >
      Demo connection
    </span>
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
