'use client'

import { ArrowUpRight, CircleHelp, CircleCheck, CircleX, Link2 } from 'lucide-react'
import Link from 'next/link'

import { coverage } from '@/lib/dashboard/selectors'
import { words } from '@/lib/dashboard/views'

import { useDashboard } from './DashboardProvider'

const OUTCOMES = [
  {
    icon: CircleCheck,
    word: 'Found',
    color: 'text-pass bg-pass-soft',
    body: 'The agent named the product and stated the approved fact correctly.',
  },
  {
    icon: CircleHelp,
    word: 'Unknown',
    color: 'text-idle bg-idle-soft',
    body: 'The agent could not find the product, or did not state the fact.',
  },
  {
    icon: CircleX,
    word: 'Wrong',
    color: 'text-fail bg-fail-soft',
    body: 'The agent stated the fact differently from what you approved.',
  },
  {
    icon: Link2,
    word: 'Cited sources',
    color: 'text-accent bg-accent-soft',
    body: 'Which pages the agent relied on: your store, a marketplace, a forum or a gift guide.',
  },
] as const

/**
 * AI visibility, kept separate from price. The contract carries no discovery results yet, so this
 * page says what it will show, the case's discovery coverage as reported, and nothing invented.
 */
export function DiscoveryStatus() {
  const { state, status } = useDashboard()
  const c = status === 'unavailable' ? undefined : coverage(state)

  return (
    <div className="flex flex-col gap-8">
      <section
        aria-labelledby="discovery-now"
        className="bg-dots-soft flex flex-col gap-3 rounded-[24px] border border-black/[0.06] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,.03),0_18px_44px_rgba(0,0,0,.07)]"
      >
        <span className="text-[12px] font-medium tracking-[0.08em] text-ink-muted uppercase">
          Your store
        </span>
        <h2 id="discovery-now" className="text-[20px] font-medium tracking-[-0.015em] text-ink">
          No AI visibility results yet
        </h2>
        {c ? (
          <p className="text-[14px] leading-[21px] text-ink-muted">
            The verifier reports discovery as{' '}
            <span className="rounded-[6px] bg-[#f3f3f3] px-1.5 py-0.5 font-mono text-[12.5px] text-ink">
              {words(c.discovery)}
            </span>{' '}
            for this case. Discovery checks are not part of today&apos;s results, so nothing is
            shown as found or wrong.
          </p>
        ) : (
          <p className="text-[14px] leading-[21px] text-ink-muted">
            {status === 'unavailable'
              ? 'Live checks aren’t connected yet, so there is no discovery coverage to report.'
              : 'No check has run yet, so there is no discovery coverage to report.'}{' '}
            Parity never fills this page with sample results.
          </p>
        )}
      </section>

      <section aria-labelledby="discovery-will" className="flex flex-col gap-4">
        <h2
          id="discovery-will"
          className="text-[13px] font-semibold tracking-[0.14em] text-ink-muted uppercase"
        >
          What this page will show
        </h2>
        <p className="max-w-[720px] text-[14px] leading-[21px] text-ink-muted">
          For each product fact you approve (name, price, availability, shipping), an AI agent is
          asked broad and specific shopping questions. Each fact gets one of three outcomes, with
          the sources the agent cited.
        </p>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {OUTCOMES.map(({ icon: Icon, word, color, body }) => (
            <li
              key={word}
              className="flex flex-col gap-2 rounded-[24px] border border-black/[0.06] bg-white p-4"
            >
              <span
                className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] font-medium ${color}`}
              >
                <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                {word}
              </span>
              <span className="text-[13px] leading-[19px] text-ink-muted">{body}</span>
            </li>
          ))}
        </ul>
      </section>

      <Link
        href="/dashboard/cases/shopify-mugs"
        className="group flex flex-wrap items-center gap-3 rounded-[24px] border border-black/[0.06] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,.03),0_18px_44px_rgba(0,0,0,.07)] transition-shadow hover:shadow-[0_1px_2px_rgba(0,0,0,.04),0_24px_56px_rgba(0,0,0,.11)]"
      >
        <span className="flex flex-col">
          <span className="text-[12px] text-ink-muted">Documented case · AI visibility</span>
          <span className="text-[15px] font-medium text-ink">
            A Shopify merchant found AI answers cited Reddit and gift guides, not their store
          </span>
        </span>
        <span className="ml-auto flex items-center gap-1 text-[13px] text-ink-soft group-hover:text-accent">
          Open case <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
        </span>
      </Link>
    </div>
  )
}
