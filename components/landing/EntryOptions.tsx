import { ArrowRight, GitBranch, Globe, Plug, Store, type LucideIcon } from 'lucide-react'
import Link from 'next/link'

import { PixelField, type Palette } from './PixelField'

const PALETTES: Record<string, Palette> = {
  blue: { base: '#317bc1', light: ['#a5cdf2', '#7dccf0'], mid: ['#72aeea', '#3666ae'] },
  green: { base: '#28d05a', light: ['#a4efbd', '#8be8ac'], mid: ['#77e9a0', '#1fae4a'] },
  orange: { base: '#c85423', light: ['#f0bea6', '#ecad8f'], mid: ['#e49c78', '#d86012'] },
  purple: { base: '#6b25c4', light: ['#c7a6f3', '#b58ff0'], mid: ['#a274ea', '#842ade'] },
}

const OPTIONS: {
  title: string
  icon: LucideIcon
  palette: keyof typeof PALETTES
  verifies: string
  limit: string
  href?: string
  cta: string
}[] = [
  {
    title: 'Sample store',
    icon: Store,
    palette: 'blue',
    verifies:
      'Runs the holiday scenario on a store our team controls, including a proposed repair.',
    limit: 'Synthetic store. Every run is labeled a live test of the sample or a recorded replay.',
    href: '/run',
    cta: 'Run the sample',
  },
  {
    title: 'Public URL',
    icon: Globe,
    palette: 'green',
    verifies: 'Observes a permitted public product page and its machine-readable product data.',
    limit:
      'No private policy, merchant connection or writes. Cart checks need an authorized environment.',
    cta: 'Not in this demo',
  },
  {
    title: 'Connected store',
    icon: Plug,
    palette: 'orange',
    verifies: 'Checks the products, rules, market and permissions your connection approves.',
    limit: 'Lists only the reads your connection supports. Shows Reconnect when access expires.',
    cta: 'Not in this demo',
  },
  {
    title: 'Connected source',
    icon: GitBranch,
    palette: 'purple',
    verifies: 'Attaches the code behind your store when a finding is caused by code.',
    limit: 'Optional. Needs a named preview scope. Never asks you to paste a token here.',
    cta: 'Not in this demo',
  },
]

/** PRD page 9 entry options, as the reference's hover cards: dotted gray at rest, a colored pixel fill on hover. */
export function EntryOptions() {
  return (
    <ul className="grid gap-8 sm:grid-cols-2 xl:grid-cols-4">
      {OPTIONS.map((o) => {
        const Icon = o.icon
        const body = (
          <>
            <span className="absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-within:opacity-100">
              <PixelField palette={PALETTES[o.palette]} seed={o.title.length} density={1.4} />
            </span>
            <span className="relative flex h-full flex-col p-7">
              <span className="flex h-11 w-11 items-center justify-center rounded-[6px] border border-[#e5e5e5] bg-white text-ink">
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
              <span className="mt-auto text-[25px] font-medium tracking-[-0.03em] text-ink transition-colors duration-300 group-hover:text-white">
                {o.title}
              </span>
              <span className="mt-3 text-[15px] leading-[21px] text-ink-soft transition-colors duration-300 group-hover:text-white">
                {o.verifies}
              </span>
              <span className="mt-4 border-t border-[#e5e5e5] pt-4 text-[13px] leading-[19px] text-ink-muted transition-colors duration-300 group-hover:border-white/30 group-hover:text-white/85">
                <span className="mb-1 block font-mono text-[11px] tracking-[0.08em] uppercase">
                  Limit
                </span>
                {o.limit}
              </span>
              <span
                className={`pill pill-sm mt-6 self-start ${o.href ? 'pill-secondary' : 'pointer-events-none border border-line bg-white/80 text-ink-muted'}`}
              >
                {o.cta}
                {o.href && <ArrowRight aria-hidden="true" className="h-4 w-4" />}
              </span>
            </span>
          </>
        )
        const card =
          'group relative block h-[470px] overflow-hidden border border-[#e5e5e5] bg-[#f6f6f6] bg-dots-soft text-left'

        return (
          <li key={o.title}>
            {o.href ? (
              <Link href={o.href} className={card}>
                {body}
              </Link>
            ) : (
              <div
                className={card}
                tabIndex={0}
                aria-label={`${o.title}: not available in this demo`}
              >
                {body}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
