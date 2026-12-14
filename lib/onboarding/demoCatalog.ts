/**
 * A small, clearly fictional catalog for Setup's product picker.
 *
 * Connections are UI only today (docs/phases/dashboard-plan.md), so no real store catalog is
 * read. The picker labels this list "Demo catalog". When a connection can list products, replace
 * this with the store's own and keep the same shape.
 */
export type DemoProduct = {
  /** Used as the `variant` of a check request. */
  id: string
  name: string
  /** What a shopper pays before any offer, in integer cents. */
  priceCents: number
  category: string
}

export const DEMO_CATALOG: readonly DemoProduct[] = [
  {
    id: 'daily-moisturizer-100ml',
    name: 'Daily Moisturizer 100 ml',
    priceCents: 2800,
    category: 'Skincare',
  },
  {
    id: 'gentle-cleanser-150ml',
    name: 'Gentle Cleanser 150 ml',
    priceCents: 1800,
    category: 'Skincare',
  },
  {
    id: 'vitamin-c-serum-30ml',
    name: 'Vitamin C Serum 30 ml',
    priceCents: 3400,
    category: 'Skincare',
  },
  {
    id: 'overnight-mask-50ml',
    name: 'Overnight Mask 50 ml',
    priceCents: 3000,
    category: 'Skincare',
  },
  { id: 'hand-cream-75ml', name: 'Hand Cream 75 ml', priceCents: 1400, category: 'Body' },
  { id: 'lip-balm-trio', name: 'Lip Balm Trio', priceCents: 1200, category: 'Body' },
  { id: 'holiday-gift-set', name: 'Holiday Gift Set', priceCents: 5900, category: 'Gifts' },
  { id: 'travel-kit', name: 'Travel Kit', priceCents: 2400, category: 'Gifts' },
]

/** Preselected so the merchant can move on without choosing. */
export const DEFAULT_PRODUCT_IDS: readonly string[] = [
  'daily-moisturizer-100ml',
  'holiday-gift-set',
  'vitamin-c-serum-30ml',
]
