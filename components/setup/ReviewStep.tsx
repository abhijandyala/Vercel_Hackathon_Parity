'use client'

import { Pencil } from 'lucide-react'

import type { Setup } from '@/lib/onboarding/workspace'

import { COHORTS, describeOffer, marketName, STEPS } from './options'
import { CARD, Chip } from './ui'

function Section({
  title,
  step,
  onEdit,
  children,
}: {
  title: string
  step: number
  onEdit: (step: number) => void
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-3 py-5 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[13px] font-semibold tracking-[0.14em] text-ink-muted uppercase">
          {title}
        </h2>
        <button
          type="button"
          onClick={() => onEdit(step)}
          aria-label={`Edit ${title.toLowerCase()}`}
          className="flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-accent transition-colors hover:bg-[#eef5fc]"
        >
          <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
          Edit
        </button>
      </div>
      {children}
    </section>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[15px]">
      <dt className="w-[120px] shrink-0 text-ink-muted">{label}</dt>
      <dd className="text-ink">{children}</dd>
    </div>
  )
}

/** Screen 4: everything in one place, each part one click from its screen. */
export function ReviewStep({
  setup,
  storeName,
  snapshot,
  onEdit,
}: {
  setup: Setup
  storeName: string
  snapshot: string | undefined
  onEdit: (step: number) => void
}) {
  return (
    <div className={`flex flex-col divide-y divide-[#eeeeee] p-6 sm:p-8 ${CARD}`}>
      <Section title={STEPS[0]} step={0} onEdit={onEdit}>
        <p className="text-[14px] text-ink-muted">
          {setup.products.length} from the demo catalog for {storeName}. The first check starts with
          the first one.
        </p>
        <ul className="flex flex-wrap gap-2">
          {setup.products.map((p) => (
            <li
              key={p.id}
              className="rounded-full border border-black/[0.06] bg-white px-3 py-1 text-[14px] text-ink"
            >
              {p.name}
            </li>
          ))}
        </ul>
      </Section>

      <Section title={STEPS[1]} step={1} onEdit={onEdit}>
        <ul className="flex flex-col gap-2">
          {setup.offers.map((o) => (
            <li key={o.id} className="flex flex-col gap-0.5">
              <span className="text-[15px] font-medium text-ink">{o.label}</span>
              <span className="text-[13px] text-ink-muted">{describeOffer(o)}</span>
            </li>
          ))}
        </ul>
        {snapshot && (
          <p className="flex items-center gap-2 text-[13px] text-ink-muted">
            Measured against <Chip>{snapshot}</Chip>
          </p>
        )}
      </Section>

      <Section title={STEPS[2]} step={2} onEdit={onEdit}>
        <dl className="flex flex-col gap-2">
          <Row label="Compare">
            {COHORTS.filter((c) => setup.cohorts.includes(c.value))
              .map((c) => c.label)
              .join(' and ')}
          </Row>
          <Row label="Market">{marketName(setup.market)}</Row>
          <Row label="Currency">{setup.currency}</Row>
          <Row label="Schedule">{setup.schedule === 'daily' ? 'Daily' : 'Manual'}</Row>
        </dl>
      </Section>
    </div>
  )
}
