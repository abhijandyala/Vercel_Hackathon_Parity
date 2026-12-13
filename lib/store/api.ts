/**
 * The machine-facing surface of the sample store: the allowlisted actions a
 * shopping agent may use (PRD 02 page 7, Path B). Read-only; nothing places an order.
 */
import { agentQuote } from './agent-quote'
import { PRODUCT, STORE_REF, VARIANTS } from './catalog'
import { HOLIDAY_1, type Shopper } from './policy'
import { MAX_QUANTITY, type QuoteRequest } from './pricing'
import { STORE_REVISION } from './revision'

export const API_BASE = '/api/sample-store'

export function storeIndex() {
  return {
    store_ref: STORE_REF,
    revision: STORE_REVISION,
    notice: 'Fictional sample store. No real products, orders, payments or customer data.',
    actions: [
      {
        name: 'get_catalog',
        method: 'GET',
        path: `${API_BASE}/catalog`,
        description: 'Products and sizes with their list prices.',
      },
      {
        name: 'quote_cart',
        method: 'POST',
        path: `${API_BASE}/quote`,
        description: 'Cart quote for one size before tax, for a given shopper. Places no order.',
        input: {
          variant: VARIANTS.map((v) => v.id),
          quantity: `integer 1-${MAX_QUANTITY}`,
          shopper: ['new', 'returning'],
          market: [HOLIDAY_1.market],
          currency: [HOLIDAY_1.currency],
        },
      },
    ],
  }
}

export function catalogFeed() {
  return {
    store_ref: STORE_REF,
    revision: STORE_REVISION,
    currency: HOLIDAY_1.currency,
    products: [
      {
        id: PRODUCT.id,
        brand: PRODUCT.brand,
        name: PRODUCT.name,
        description: PRODUCT.description,
        image: PRODUCT.image,
        variants: VARIANTS.map((v) => ({
          id: v.id,
          size_ml: v.size_ml,
          list_price_cents: v.base_cents,
          in_stock: true,
        })),
      },
    ],
  }
}

type QuoteResponse = { status: number; body: Record<string, unknown> }

/** Handles one quote_cart call from an already-parsed JSON body. Never throws. */
export function handleQuote(body: unknown, now: Date): QuoteResponse {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { status: 400, body: { error: 'invalid_request', detail: 'Send a JSON object.' } }
  }
  const b = body as Record<string, unknown>
  const missing = ['variant', 'quantity', 'shopper', 'market', 'currency'].filter((k) => !(k in b))
  if (missing.length > 0) {
    return {
      status: 400,
      body: { error: 'invalid_request', detail: `Missing: ${missing.join(', ')}.` },
    }
  }
  const request: QuoteRequest = {
    variant: String(b.variant),
    quantity: typeof b.quantity === 'number' ? b.quantity : Number.NaN,
    shopper: b.shopper as Shopper,
    market: String(b.market),
    currency: String(b.currency),
  }
  const result = agentQuote(request)
  if (!result.ok) {
    return { status: 422, body: { error: result.reason } }
  }

  return {
    status: 200,
    body: {
      store_ref: STORE_REF,
      revision: STORE_REVISION,
      snapshot: HOLIDAY_1.id,
      quoted_at: now.toISOString().replace(/\.\d{3}Z$/, 'Z'),
      request,
      quote: result.quote,
    },
  }
}
