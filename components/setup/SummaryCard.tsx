import type { Setup } from '@/lib/onboarding/workspace'

import { COHORTS, describeOffer, marketName } from './options'
import { CARD } from './ui'

const NONE = '—'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-3 first:pt-0 last:pb-0">
      <dt className="text-[13px] text-ink-muted">{label}</dt>
      <dd className="min-w-0 text-[14px] leading-[20px] text-ink">{children}</dd>
    </div>
  )
}

/** The live choices so far, beside screens 1 to 3. Review replaces it on screen 4. */
export function SummaryCard({ setup, storeName }: { setup: Setup; storeName: string }) {
  const cohorts = COHORTS.filter((c) => setup.cohorts.includes(c.value)).map((c) => c.label)
  const names = setup.products.map((p) => p.name).join(', ')

  return (
    <section aria-labelledby="setup-summary" className={`flex flex-col gap-4 p-5 ${CARD}`}>
      <h2 id="setup-summary" className="text-[15px] font-medium text-ink">
        Your first check
      </h2>
      <dl className="flex flex-col divide-y divide-[#eeeeee]">
        <Row label="Store">
          <span className="block truncate">{storeName}</span>
        </Row>
        <Row label="Products">
          {setup.products.length ? (
            <span className="line-clamp-2" title={names}>
              {setup.products.length}: {names}
            </span>
          ) : (
            NONE
          )}
        </Row>
        <Row label="Offers">
          {setup.offers.length ? (
            <ul className="flex flex-col gap-0.5">
              {setup.offers.map((o) => (
                <li key={o.id} className="truncate" title={describeOffer(o)}>
                  {describeOffer(o)}
                </li>
              ))}
            </ul>
          ) : (
            NONE
          )}
        </Row>
        <Row label="Customers">{cohorts.length ? cohorts.join(' and ') : NONE}</Row>
        <Row label="Market">
          {setup.market ? `${marketName(setup.market)}, ${setup.currency}` : NONE}
        </Row>
        <Row label="Schedule">{setup.schedule === 'daily' ? 'Daily' : 'Manual'}</Row>
      </dl>
    </section>
  )
}
