/** The storefront cart: what a person sees after adding to cart. */
import {
  checkRequest,
  holidayDiscountCents,
  isHolidayEligible,
  merchandiseCents,
  quoteLine,
  standardShippingCents,
  type QuoteLine,
  type QuoteRejection,
  type QuoteRequest,
} from './pricing'

export function cartQuote(
  req: QuoteRequest,
): { ok: true; quote: QuoteLine } | { ok: false; reason: QuoteRejection } {
  const checked = checkRequest(req)
  if (!checked.ok) {
    return checked
  }
  const merchandise = merchandiseCents(checked.variant, req.quantity)
  const discount = isHolidayEligible(req.shopper) ? holidayDiscountCents(merchandise) : 0

  return {
    ok: true,
    quote: quoteLine(checked.variant, req.quantity, discount, standardShippingCents(req.shopper)),
  }
}
