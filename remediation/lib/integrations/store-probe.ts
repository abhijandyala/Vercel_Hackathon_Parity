/**
 * Probes Person 1's sample store at a deployment URL (production or a repair preview).
 * Routes as on origin/person-1: GET /api/sample-store (index with `revision`),
 * POST /api/sample-store/quote (quote_cart). Previews behind Vercel Deployment Protection need
 * `VERCEL_AUTOMATION_BYPASS_SECRET`, sent as `x-vercel-protection-bypass` when set.
 */
import { failFromResponse, optionalEnv } from './env'

export type Shopper = 'new' | 'returning'

export type QuoteLine = {
  variant: string
  quantity: number
  currency: string
  base_cents: number
  discount_cents: number
  line_cents: number
  shipping_cents: number
  tax_included: boolean
  next_action: string
  [extra: string]: unknown
}

export type QuoteProbe = {
  store_ref: string
  revision: string
  snapshot: string
  quoted_at: string
  request: Record<string, unknown>
  quote: QuoteLine
}

function base(url: string): string {
  return url.replace(/\/+$/, '')
}

function headers(json: boolean): Record<string, string> {
  const h: Record<string, string> = { Accept: 'application/json' }
  if (json) h['Content-Type'] = 'application/json'
  const bypass = optionalEnv('VERCEL_AUTOMATION_BYPASS_SECRET')
  if (bypass) h['x-vercel-protection-bypass'] = bypass
  return h
}

export async function probeQuote(baseUrl: string, shopper: Shopper, timeoutMs = 10_000): Promise<QuoteProbe> {
  const res = await fetch(`${base(baseUrl)}/api/sample-store/quote`, {
    method: 'POST',
    headers: headers(true),
    body: JSON.stringify({ variant: 'LUMA-100', quantity: 1, shopper, market: 'US', currency: 'USD' }),
    signal: AbortSignal.timeout(timeoutMs),
    cache: 'no-store',
  })
  if (!res.ok) await failFromResponse('store', res)
  return (await res.json()) as QuoteProbe
}

/** The store revision a deployment reports. */
export async function probeRevision(baseUrl: string, timeoutMs = 10_000): Promise<string> {
  const res = await fetch(`${base(baseUrl)}/api/sample-store`, {
    headers: headers(false),
    signal: AbortSignal.timeout(timeoutMs),
    cache: 'no-store',
  })
  if (!res.ok) await failFromResponse('store', res)
  const body = (await res.json()) as { revision?: unknown }
  if (typeof body.revision !== 'string') throw new Error('store index has no revision')
  return body.revision
}
