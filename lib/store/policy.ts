/**
 * The approved holiday policy, HOLIDAY-1, as plain data.
 *
 * This is what the store promises. It is deliberately kept apart from the quote
 * code, so the right answer never depends on the code under test (PRD 01 page 10).
 */
export const HOLIDAY_1 = {
  id: 'HOLIDAY-1',
  market: 'US',
  currency: 'USD',
  stage: 'cart quote before tax',
  window: 'Active for the whole sample',
  new: {
    discount_percent: 20,
    standard_shipping_cents: 0,
    summary: '20% off, round discount to nearest cent, free standard shipping',
  },
  returning: {
    discount_percent: 0,
    standard_shipping_cents: 500,
    summary: 'Full price and 500 cents standard shipping',
  },
} as const

export type Shopper = 'new' | 'returning'
