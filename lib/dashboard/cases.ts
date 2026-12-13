/**
 * Documented cases: real, public examples of shoppers and AI agents getting different answers.
 *
 * Every fact here comes from the linked source, checked on Dec 13 2026. None of these were
 * checked by Parity, and none of these companies are Parity customers or partners. Keep each
 * claim inside what its source says: a third-party study, a merged pull request or one seller's
 * account. Do not add numbers the source does not give.
 */

export type CaseCategory = 'Price' | 'Catalog' | 'Cart action' | 'Shipping' | 'AI visibility'

export type CaseStatus = 'Fixed upstream' | 'Closed' | 'Reported'

/** What two surfaces showed for the same request. */
export type SidePair = { left: string; right: string }

export type DocumentedCase = {
  id: string
  company: string
  title: string
  category: CaseCategory
  status: CaseStatus
  /** When it was observed or reported (YYYY-MM-DD). */
  reported: string
  /** When it was fixed or closed, if it was. */
  resolved?: string
  /** The two surfaces being compared, e.g. the store's page and an AI answer. */
  surfaces: SidePair
  summary: string
  before: SidePair
  after?: SidePair
  /** A price difference the source states, in cents, with what it means. */
  gap?: { cents: number; words: string }
  /** What Parity would check to catch it. */
  parityCheck: string
  /** What the source does not establish. */
  caveat: string
  source: { label: string; href: string }
}

export const DOCUMENTED_CASES: readonly DocumentedCase[] = [
  {
    id: 'best-buy-mixer',
    company: 'Best Buy · KitchenAid',
    title: 'An AI answer quoted a refurbished mixer’s price',
    category: 'Price',
    status: 'Reported',
    reported: '2026-11-04',
    surfaces: { left: 'Best Buy product page', right: 'ChatGPT answer' },
    summary:
      'Asked where to buy a KitchenAid Artisan stand mixer, ChatGPT sent shoppers to Best Buy at $219.99. Best Buy was charging $349.99. The lower price belonged to a refurbished bowl-lift mixer on the same page.',
    before: { left: '$349.99', right: '$219.99' },
    gap: { cents: 13000, words: 'below the real price' },
    parityCheck: 'Match model and condition before comparing price.',
    caveat:
      'A point-in-time study by Core dna, not a Best Buy error. In the same test, answers naming an NRF Top 100 retailer had the wrong price 13 times out of 38.',
    source: {
      label: 'Core dna, ChatGPT Black Friday prices, Nov 2026',
      href: 'https://www.coredna.com/blogs/chatgpt-black-friday-prices-us',
    },
  },
  {
    id: 'vercel-shop-552',
    company: 'Vercel · vercel/shop',
    title: 'Same search URL, different products for agents',
    category: 'Catalog',
    status: 'Fixed upstream',
    reported: '2026-09-03',
    resolved: '2026-09-03',
    surfaces: { left: 'HTML page for shoppers', right: 'Markdown for agents' },
    summary:
      'The Markdown version of search and collection pages read cached data while the HTML page read live data, so a shopper and an agent could get different products and filter counts for the same URL.',
    before: { left: 'Live product set', right: 'Cached product set (could differ)' },
    after: {
      left: '20, 18 and 20 products',
      right: '20, 18 and 20 products, identical',
    },
    parityCheck: 'Compare the ordered product IDs on both surfaces, not just the counts.',
    caveat:
      'Found and fixed in Vercel’s open-source storefront template. Verified on three URLs by the pull request’s author.',
    source: {
      label: 'vercel/shop #552, merged Sep 3 2026',
      href: 'https://github.com/vercel/shop/pull/552',
    },
  },
  {
    id: 'vercel-shop-621',
    company: 'Vercel · Shopify',
    title: 'An agent offered an Add to Cart that Shopify rejected',
    category: 'Cart action',
    status: 'Fixed upstream',
    reported: '2026-09-26',
    resolved: '2026-09-26',
    surfaces: { left: 'Product page', right: 'Agent variant picker' },
    summary:
      'For subscription-only products, the agent’s variant picker offered Add to Cart, which Shopify rejected. The product page required choosing a subscription first.',
    before: { left: 'Choose a subscription', right: 'Add to Cart (rejected)' },
    after: { left: 'Choose a subscription', right: 'Choose a subscription' },
    parityCheck: 'Check the next action a shopper can take, not only the price.',
    caveat:
      'The fix landed in #625. #621 closed without merging. The picker was not exercised in a live agent conversation.',
    source: {
      label: 'vercel/shop #621 and #625, Sep 26 2026',
      href: 'https://github.com/vercel/shop/pull/621',
    },
  },
  {
    id: 'saleor-10928',
    company: 'Saleor',
    title: 'A discount voucher made the order cost more',
    category: 'Shipping',
    status: 'Closed',
    reported: '2022-10-16',
    resolved: '2022-10-17',
    surfaces: { left: 'Without the voucher', right: 'With a $5 voucher' },
    summary:
      'With free shipping over $75, a $5 voucher dropped a $75 order below the threshold, so $15 shipping came back. Applying the discount made the total higher.',
    before: { left: '$75.00, free shipping', right: '$85.00, $15 shipping' },
    gap: { cents: 1000, words: 'more with the discount' },
    parityCheck: 'Ask which subtotal qualifies for free shipping before calling it an error.',
    caveat:
      'The worked example comes from the issue itself. It is a 2022 feature request about how thresholds are computed, not a current bug.',
    source: {
      label: 'saleor/saleor #10928, Oct 2022',
      href: 'https://github.com/saleor/saleor/issues/10928',
    },
  },
  {
    id: 'shopify-mugs',
    company: 'Shopify merchant',
    title: 'A store that shows up on Google but barely in AI answers',
    category: 'AI visibility',
    status: 'Reported',
    reported: '2026-04-26',
    surfaces: { left: 'Google search', right: 'ChatGPT answers' },
    summary:
      'A handmade mug seller found that ChatGPT cited Reddit threads, Etsy listings and gift guides for their products, almost never their own product pages, unless the question was very narrow.',
    before: { left: 'Store pages found', right: 'Reddit, Etsy and gift guides cited' },
    parityCheck: 'Compare broad and specific discovery questions, and log which sources are cited.',
    caveat: 'One seller’s account on the Shopify Community forum.',
    source: {
      label: 'Shopify Community thread, Apr 2026',
      href: 'https://community.shopify.com/t/why-does-chatgpt-cite-reddit-and-gift-guides-for-my-products-instead-of-my-actual-shopify-pages/614789',
    },
  },
]

export function caseById(id: string): DocumentedCase | undefined {
  return DOCUMENTED_CASES.find((c) => c.id === id)
}

/** Counts by category, in a fixed order, for the overview. */
export function casesByCategory(cases: readonly DocumentedCase[] = DOCUMENTED_CASES) {
  const order: CaseCategory[] = ['Price', 'Catalog', 'Cart action', 'Shipping', 'AI visibility']

  return order
    .map((category) => ({ category, count: cases.filter((c) => c.category === category).length }))
    .filter((c) => c.count > 0)
}
