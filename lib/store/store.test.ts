import { describe, expect, test } from 'vitest'

import { LUMA_01_EVENTS, LUMA_01_POLICY } from '@/fixtures/luma-01'
import { quoteLine as quoteLineSchema } from '@/lib/contract/schemas'

import { agentQuote } from './agent-quote'
import { APPROVED_ATTRIBUTES, PRODUCT, VARIANTS } from './catalog'
import { cartQuote } from './cart-quote'
import { HOLIDAY_1, type Shopper } from './policy'
import { holidayDiscountCents, type QuoteRequest } from './pricing'

type Observed = Record<Shopper, { browser: unknown; agent_tool: unknown }>
type CheckData = { target_revision: string; expected: Record<Shopper, unknown>; observed: Observed }

/** The B1 baseline check from the shared sample messages (sample-event-02). */
const b1 = LUMA_01_EVENTS.find((e) => e.event_id === 'sample-event-02')!.data as CheckData

const request = (shopper: Shopper, over: Partial<QuoteRequest> = {}): QuoteRequest => ({
  variant: 'LUMA-100',
  quantity: 1,
  shopper,
  market: 'US',
  currency: 'USD',
  ...over,
})

const quoteOf = (r: ReturnType<typeof cartQuote>) => {
  if (!r.ok) {
    throw new Error(r.reason)
  }

  return r.quote
}

describe('B1 reproduces the shared sample exactly', () => {
  test('the sample message is the B1 check', () => {
    expect(b1.target_revision).toBe('B1')
  })

  for (const shopper of ['new', 'returning'] as const) {
    test(`${shopper} shopper: the storefront cart matches the browser observation and the policy`, () => {
      const cart = quoteOf(cartQuote(request(shopper)))
      expect(cart).toEqual(b1.observed[shopper].browser)
      expect(cart).toEqual(b1.expected[shopper])
    })

    test(`${shopper} shopper: the agent quote matches the agent observation`, () => {
      expect(quoteOf(agentQuote(request(shopper)))).toEqual(b1.observed[shopper].agent_tool)
    })
  }

  test('the defect: the new shopper sees $31.99 in the cart, the agent is quoted $39.99', () => {
    expect(quoteOf(cartQuote(request('new'))).line_cents).toBe(3199)
    expect(quoteOf(agentQuote(request('new'))).line_cents).toBe(3999)
  })

  test('the returning control gets the same quote on both paths', () => {
    expect(quoteOf(agentQuote(request('returning')))).toEqual(
      quoteOf(cartQuote(request('returning'))),
    )
  })

  test('every quote fits the shared message contract', () => {
    for (const shopper of ['new', 'returning'] as const) {
      expect(quoteLineSchema.safeParse(quoteOf(cartQuote(request(shopper)))).success).toBe(true)
      expect(quoteLineSchema.safeParse(quoteOf(agentQuote(request(shopper)))).success).toBe(true)
    }
  })
})

describe('approved policy', () => {
  test('matches the policy in the shared sample file', () => {
    expect(HOLIDAY_1.id).toBe(LUMA_01_POLICY.id)
    expect(HOLIDAY_1.market).toBe(LUMA_01_POLICY.market)
    expect(HOLIDAY_1.stage).toBe(LUMA_01_POLICY.stage)
    expect(HOLIDAY_1.new.summary).toBe(LUMA_01_POLICY.new)
    expect(HOLIDAY_1.returning.summary).toBe(LUMA_01_POLICY.returning)
  })

  test('the 799.8-cent discount rounds to 800', () => {
    expect(holidayDiscountCents(3999)).toBe(800)
    expect(holidayDiscountCents(2499)).toBe(500) // 499.8
    expect(holidayDiscountCents(3999 * 3)).toBe(2399) // 2399.4
  })

  test('quantity scales the line, in whole cents', () => {
    expect(quoteOf(cartQuote(request('new', { quantity: 2 })))).toMatchObject({
      base_cents: 7998,
      discount_cents: 1600,
      line_cents: 6398,
    })
  })
})

describe('requests outside the sample are refused, never guessed', () => {
  const cases: [Partial<QuoteRequest>, string][] = [
    [{ variant: 'LUMA-75' }, 'unknown_variant'],
    [{ quantity: 0 }, 'invalid_quantity'],
    [{ quantity: 1.5 }, 'invalid_quantity'],
    [{ quantity: 11 }, 'invalid_quantity'],
    [{ shopper: 'vip' as Shopper }, 'unknown_shopper'],
    [{ market: 'CA' }, 'unsupported_market'],
    [{ currency: 'EUR' }, 'unsupported_currency'],
  ]
  for (const [over, reason] of cases) {
    test(`${JSON.stringify(over)} → ${reason}`, () => {
      expect(cartQuote(request('new', over))).toEqual({ ok: false, reason })
      expect(agentQuote(request('new', over))).toEqual({ ok: false, reason })
    })
  }
})

describe('catalog', () => {
  test('three sizes with stable, unique identities; 100 ml is $39.99', () => {
    expect(VARIANTS.map((v) => v.id)).toEqual(['LUMA-50', 'LUMA-100', 'LUMA-200'])
    expect(VARIANTS.find((v) => v.id === 'LUMA-100')?.base_cents).toBe(3999)
  })

  test('discovery: no public text says fragrance-free; the approved catalog does', () => {
    expect(JSON.stringify({ PRODUCT, VARIANTS })).not.toMatch(/fragrance/i)
    expect(APPROVED_ATTRIBUTES.fragrance_free).toBe(true)
  })
})
