'use client'

import { Pencil } from 'lucide-react'

import type { Setup } from '@/lib/onboarding/workspace'

import { COHORTS, describeOffer, marketName } from './options'
import { CARD } from './ui'

/** One summary row: label, value, and an Edit link back to its screen when it has one. */
function Row({
  label,
  edit,
  children,
}: {
  label: string
  edit?: () => void
  children: React.ReactNode
}) {
  return (
    <div className="grid grid-cols-[120px_1fr_auto] items-center gap-3 border-t border-[#eeeeee] py-4 text-[16px] first:border-t-0 lg:nth-2:border-t-0">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="min-w-0 text-ink">{children}</dd>
      <dd>
        {edit && (
          <button
            type="button"
            onClick={edit}
            aria-label={`Edit ${label.toLowerCase()}`}
            className="flex items-center gap-1 rounded-[6px] px-1.5 text-[13px] font-medium text-accent hover:bg-[#eef5fc]"
          >
            <Pencil aria-hidden="true" className="h-3 w-3" />
            Edit
          </button>
        )}
      </dd>
    </div>
  )
}

/** Screen 4: everything in one place, each part one click from its screen, in two columns on wide screens. */
export function ReviewStep({
  setup,
  storeName,
  onEdit,
}: {
  setup: Setup
  storeName: string
  onEdit: (step: number) => void
}) {
  return (
    <dl className={`grid px-5 py-2 sm:px-6 lg:grid-cols-2 lg:gap-x-12 ${CARD}`}>
      <Row label="Store">{storeName}</Row>
      <Row label="Products" edit={() => onEdit(0)}>
        {setup.products.map((p) => p.name).join(', ')}
      </Row>
      <Row label="Offers" edit={() => onEdit(1)}>
        <ul>
          {setup.offers.map((o) => (
            <li key={o.id}>{describeOffer(o)}</li>
          ))}
        </ul>
      </Row>
      <Row label="Customers" edit={() => onEdit(2)}>
        {COHORTS.filter((c) => setup.cohorts.includes(c.value))
          .map((c) => c.label)
          .join(' and ')}
      </Row>
      <Row label="Market" edit={() => onEdit(2)}>
        {marketName(setup.market)}, {setup.currency}
      </Row>
      <Row label="Schedule" edit={() => onEdit(2)}>
        {setup.schedule === 'daily' ? 'Daily' : 'Manual'}
      </Row>
    </dl>
  )
}
