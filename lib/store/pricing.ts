/**
 * Pricing building blocks shared by the storefront cart and the agent quote.
 * Money is always integer cents; tax is never included at the cart quote.
 */
import { findVariant, type Variant } from './catalog'
import { HOLIDAY_1, type Shopper } from './policy'

export const MAX_QUANTITY = 10

export type QuoteRequest = {
  variant: string
  quantity: number
  shopper: Shopper
  market: string
  currency: string
}

/** The shared quote shape (the contract's `quoteLine`), as both paths return it. */
export type QuoteLine = {
  variant: string
  quantity: number
  currency: string
  base_cents: number
  discount_cents: number
  line_cents: number
  shipping_cents: number
  tax_included: false
  next_action: 'review_cart'
}

export type QuoteRejection =
  | 'unknown_variant'
  | 'invalid_quantity'
  | 'unknown_shopper'
  | 'unsupported_market'
  | 'unsupported_currency'

export type Checked = { ok: true; variant: Variant } | { ok: false; reason: QuoteRejection }

/** Checks a request before any price is worked out. Never throws. */
export function checkRequest(req: QuoteRequest): Checked {
  const variant = findVariant(req.variant)
  if (!variant) {
    return { ok: false, reason: 'unknown_variant' }
  }
  if (!Number.isInteger(req.quantity) || req.quantity < 1 || req.quantity > MAX_QUANTITY) {
    return { ok: false, reason: 'invalid_quantity' }
  }
  if (req.shopper !== 'new' && req.shopper !== 'returning') {
    return { ok: false, reason: 'unknown_shopper' }
  }
  if (req.market !== HOLIDAY_1.market) {
    return { ok: false, reason: 'unsupported_market' }
  }
  if (req.currency !== HOLIDAY_1.currency) {
    return { ok: false, reason: 'unsupported_currency' }
  }

  return { ok: true, variant }
}

export function merchandiseCents(variant: Variant, quantity: number): number {
  return variant.base_cents * quantity
}

/** Only a new customer's first order qualifies for the holiday offer. */
export function isHolidayEligible(shopper: Shopper): boolean {
  return shopper === 'new'
}

/** 20% of the merchandise, rounded to the nearest cent: 799.8 becomes 800. */
export function holidayDiscountCents(merchandise: number): number {
  return Math.round((merchandise * HOLIDAY_1.new.discount_percent) / 100)
}

export function standardShippingCents(shopper: Shopper): number {
  return HOLIDAY_1[shopper].standard_shipping_cents
}

export function quoteLine(
  variant: Variant,
  quantity: number,
  discount_cents: number,
  shipping_cents: number,
): QuoteLine {
  const base_cents = merchandiseCents(variant, quantity)

  return {
    variant: variant.id,
    quantity,
    currency: HOLIDAY_1.currency,
    base_cents,
    discount_cents,
    line_cents: base_cents - discount_cents,
    shipping_cents,
    tax_included: false,
    next_action: 'review_cart',
  }
}
