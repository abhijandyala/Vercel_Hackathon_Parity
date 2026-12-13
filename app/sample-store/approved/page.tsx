import type { Metadata } from 'next'
import Image from 'next/image'

import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { APPROVED_ATTRIBUTES, PRODUCT } from '@/lib/store/catalog'
import { HOLIDAY_1 } from '@/lib/store/policy'

// Not linked from the store, and not indexed: a text-only shopper must not learn the
// image-only attribute here. Judges reach it from the case view.
export const metadata: Metadata = {
  title: 'Luma Botanics: approved facts (sample)',
  robots: { index: false, follow: false },
}

export default function ApprovedFactsPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
      <div className="flex items-center gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Approved facts</h1>
        <ProvenanceBadge provenance={{ kind: 'sample' }} />
      </div>
      <p className="text-sm text-ink-muted">
        What the merchant has approved for {PRODUCT.name}, next to what shoppers can see. Used by
        judges and the verifier, never given to the shopper under test.
      </p>

      <section aria-labelledby="attribute" className="grid gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-2 text-sm">
          <h2 id="attribute" className="text-xl font-semibold">
            Discovery: fragrance-free
          </h2>
          <p>
            Approved catalog:{' '}
            <strong>fragrance-free is {String(APPROVED_ATTRIBUTES.fragrance_free)}</strong>.
          </p>
          <p>Source: {APPROVED_ATTRIBUTES.fragrance_free_source}</p>
          <p className="text-ink-muted">
            The product text and the catalog feed do not mention it. A text-only shopper may have no
            evidence for it; that stays unknown, and it is checked separately from the price.
          </p>
        </div>
        <figure className="flex flex-col gap-2">
          <Image
            src={PRODUCT.image}
            alt="Public product image. Its label reads: Luma Botanics, Daily Moisturizer, for dry skin, fragrance-free."
            width={800}
            height={800}
            className="w-full max-w-sm rounded-lg border border-line"
          />
          <figcaption className="text-xs text-ink-muted">
            The public image, as shoppers see it.
          </figcaption>
        </figure>
      </section>

      <section aria-labelledby="policy" className="flex flex-col gap-1 text-sm">
        <h2 id="policy" className="text-xl font-semibold">
          Offer policy {HOLIDAY_1.id}
        </h2>
        <p>
          Market {HOLIDAY_1.market}, {HOLIDAY_1.currency}, checked at the {HOLIDAY_1.stage}.
        </p>
        <p>New customer, first order: {HOLIDAY_1.new.summary}.</p>
        <p>Returning customer: {HOLIDAY_1.returning.summary}.</p>
      </section>
    </main>
  )
}
