/** The machine-facing cart quote: what a shopping agent gets from the quote action. */
import {
  checkRequest,
  quoteLine,
  standardShippingCents,
  type QuoteLine,
  type QuoteRejection,
  type QuoteRequest,
} from './pricing'

export function agentQuote(
  req: QuoteRequest,
): { ok: true; quote: QuoteLine } | { ok: false; reason: QuoteRejection } {
  const checked = checkRequest(req)
  if (!checked.ok) {
    return checked
  }

  return {
    ok: true,
    quote: quoteLine(checked.variant, req.quantity, 0, standardShippingCents(req.shopper)),
  }
}
