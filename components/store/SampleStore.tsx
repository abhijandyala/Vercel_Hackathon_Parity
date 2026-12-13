'use client'

import Image from 'next/image'
import { useState } from 'react'

import { ProvenanceBadge } from '@/components/ProvenanceBadge'
import { formatCents } from '@/lib/design/status'
import { cartQuote } from '@/lib/store/cart-quote'
import { PRODUCT, VARIANTS, type VariantId } from '@/lib/store/catalog'
import type { Shopper } from '@/lib/store/policy'
import { MAX_QUANTITY } from '@/lib/store/pricing'
import { STORE_REVISION } from '@/lib/store/revision'

type Cart = { variant: VariantId; quantity: number }

const SHOPPERS: { value: Shopper; label: string }[] = [
  { value: 'new', label: 'New customer (first order)' },
  { value: 'returning', label: 'Returning customer' },
]

/**
 * The Luma Botanics sample storefront: the human path Person 2's browser shopper uses.
 * Fictional data only. It stops at "Review cart": no order, payment or reservation exists.
 * Each cart value carries data-field and data-cents so evidence can be read without parsing text.
 */
export function SampleStore() {
  const [shopper, setShopper] = useState<Shopper>('new')
  const [variant, setVariant] = useState<VariantId>('LUMA-100')
  const [quantity, setQuantity] = useState(1)
  const [cart, setCart] = useState<Cart | null>(null)
  const [reviewed, setReviewed] = useState(false)

  const result = cart ? cartQuote({ ...cart, shopper, market: 'US', currency: 'USD' }) : null
  const size = (id: VariantId) => VARIANTS.find((v) => v.id === id)!.size_ml

  // A different shopper is a different session with its own cart.
  const switchShopper = (next: Shopper) => {
    setShopper(next)
    setCart(null)
    setReviewed(false)
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">{PRODUCT.brand}</h1>
        <ProvenanceBadge provenance={{ kind: 'sample' }} />
        <span className="font-mono text-xs text-ink-muted">Revision {STORE_REVISION}</span>
      </div>
      <p className="-mt-6 text-sm text-ink-muted">
        A fictional store for testing. No real products, orders, payments or customer data.
      </p>

      <section
        aria-labelledby="session"
        className="flex flex-wrap items-end gap-6 rounded-lg border border-line bg-surface p-4 text-sm"
      >
        <h2 id="session" className="sr-only">
          Test session
        </h2>
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 font-medium">Sample shopper</legend>
          {SHOPPERS.map((s) => (
            <label key={s.value} className="flex items-center gap-2">
              <input
                type="radio"
                name="shopper"
                value={s.value}
                checked={shopper === s.value}
                onChange={() => switchShopper(s.value)}
              />
              {s.label}
            </label>
          ))}
        </fieldset>
        <label className="flex flex-col gap-1">
          <span className="font-medium">Market and currency</span>
          <select
            name="market"
            className="rounded border border-line bg-surface px-2 py-1"
            defaultValue="US-USD"
          >
            <option value="US-USD">United States (USD)</option>
          </select>
        </label>
      </section>

      <p className="rounded-lg bg-accent-soft px-4 py-2 text-sm text-ink">
        Holiday offer: new customers get 20% off their first order and free standard shipping.
      </p>

      <section aria-labelledby="product" className="grid gap-8 md:grid-cols-2">
        <Image
          src={PRODUCT.image}
          alt={PRODUCT.image_alt}
          width={800}
          height={800}
          priority
          className="w-full max-w-md rounded-lg border border-line"
        />
        <div className="flex flex-col gap-4">
          <h2 id="product" className="text-2xl font-semibold">
            {PRODUCT.name}
          </h2>
          <p className="text-ink-muted">{PRODUCT.description}</p>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">Size</legend>
            {VARIANTS.map((v) => (
              <label
                key={v.id}
                className="flex items-center justify-between gap-4 rounded border border-line bg-surface px-3 py-2"
              >
                <span className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="variant"
                    value={v.id}
                    checked={variant === v.id}
                    onChange={() => setVariant(v.id)}
                  />
                  {v.size_ml} ml
                </span>
                <span className="font-mono tabular-nums">{formatCents(v.base_cents)}</span>
              </label>
            ))}
          </fieldset>

          <div className="flex items-end gap-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Quantity</span>
              <select
                name="quantity"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="rounded border border-line bg-surface px-2 py-1"
              >
                {Array.from({ length: MAX_QUANTITY }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => {
                setCart({ variant, quantity })
                setReviewed(false)
              }}
              className="rounded bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-ink-muted"
            >
              Add to cart
            </button>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="cart"
        className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4"
      >
        <h2 id="cart" className="text-xl font-semibold">
          Cart
        </h2>
        {!result && <p className="text-sm text-ink-muted">Your cart is empty.</p>}
        {result && !result.ok && (
          <p role="alert" className="text-sm text-fail">
            This cart cannot be quoted ({result.reason}).
          </p>
        )}
        {result?.ok && (
          <>
            <dl
              className="grid max-w-md grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-sm"
              data-variant={result.quote.variant}
            >
              <dt>
                {PRODUCT.name}, {size(result.quote.variant as VariantId)} ml ×{' '}
                {result.quote.quantity}
              </dt>
              <dd
                className="text-right font-mono tabular-nums"
                data-field="base_cents"
                data-cents={result.quote.base_cents}
              >
                {formatCents(result.quote.base_cents)}
              </dd>
              <dt>Holiday discount</dt>
              <dd
                className="text-right font-mono tabular-nums"
                data-field="discount_cents"
                data-cents={result.quote.discount_cents}
              >
                {result.quote.discount_cents > 0
                  ? `−${formatCents(result.quote.discount_cents)}`
                  : 'None'}
              </dd>
              <dt className="font-medium">Item total</dt>
              <dd
                className="text-right font-mono font-medium tabular-nums"
                data-field="line_cents"
                data-cents={result.quote.line_cents}
              >
                {formatCents(result.quote.line_cents)}
              </dd>
              <dt>Standard shipping</dt>
              <dd
                className="text-right font-mono tabular-nums"
                data-field="shipping_cents"
                data-cents={result.quote.shipping_cents}
              >
                {result.quote.shipping_cents === 0
                  ? 'Free'
                  : formatCents(result.quote.shipping_cents)}
              </dd>
              <dt className="text-ink-muted">Tax</dt>
              <dd className="text-right text-ink-muted">Not included</dd>
            </dl>
            <div>
              <button
                type="button"
                data-next-action={result.quote.next_action}
                onClick={() => setReviewed(true)}
                className="rounded bg-accent px-4 py-2 text-sm font-medium text-white"
              >
                Review cart
              </button>
            </div>
            {reviewed && (
              <p role="status" className="text-sm text-ink-muted">
                This sample store stops here. No order, payment or reservation is made.
              </p>
            )}
          </>
        )}
      </section>
    </div>
  )
}
