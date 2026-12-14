/**
 * Sample history for the demo store only (Northwind Goods). Shown only while the merchant has
 * turned the demo store on, under the dashboard's "Sample data" banner. Deterministic: the same
 * numbers on every load, so screenshots and tests agree. Never shown as real results.
 */

export type Shopper = 'Website' | 'ChatGPT' | 'Perplexity' | 'Gemini' | 'Claude'
export const SHOPPERS: Shopper[] = ['Website', 'ChatGPT', 'Perplexity', 'Gemini', 'Claude']

/** Small seeded random numbers (mulberry32), so the history never changes between loads. */
function seeded(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type DemoDay = {
  /** ISO date, e.g. 2026-11-14. */
  date: string
  /** Price checks run that day, by who shopped. */
  checks: Record<Shopper, number>
  /** Checks where the price differed from what it should be. */
  mismatches: number
}

const END = Date.UTC(2026, 11, 13)
const DAY = 86_400_000

/** The last 30 days of price checks. A gap opened on Dec 3 and was fixed on Dec 12. */
export const DEMO_DAYS: DemoDay[] = (() => {
  const rand = seeded(7)
  const days: DemoDay[] = []
  for (let i = 29; i >= 0; i--) {
    const date = new Date(END - i * DAY).toISOString().slice(0, 10)
    const weekend = [0, 6].includes(new Date(END - i * DAY).getUTCDay())
    const base = weekend ? 0.6 : 1
    const n = (lo: number, hi: number) => Math.round((lo + rand() * (hi - lo)) * base)
    const checks: Record<Shopper, number> = {
      Website: n(30, 42),
      ChatGPT: n(18, 30),
      Perplexity: n(10, 18),
      Gemini: n(6, 12),
      Claude: n(4, 10),
    }
    const open = date >= '2026-12-03' && date < '2026-12-12'
    days.push({ date, checks, mismatches: open ? n(5, 11) : rand() < 0.15 ? 1 : 0 })
  }
  return days
})()

export type RunOutcome = 'match' | 'mismatch' | 'blocked'

export type DemoRun = {
  id: string
  at: string
  product: string
  shopper: Shopper
  customer: 'New customers' | 'Returning customers'
  shouldBe: number
  website: number
  agent: number
  outcome: RunOutcome
  /** One plain sentence on what happened. */
  note: string
  durationS: number
}

/** The most recent individual checks, newest first. Prices in cents. */
export const DEMO_RUNS: DemoRun[] = [
  {
    id: 'r12',
    at: '2026-12-13T19:42:00Z',
    product: 'Holiday Gift Set',
    shopper: 'ChatGPT',
    customer: 'New customers',
    shouldBe: 3199,
    website: 3199,
    agent: 3199,
    outcome: 'match',
    note: 'Same price on both paths after the fix.',
    durationS: 38,
  },
  {
    id: 'r11',
    at: '2026-12-13T18:05:00Z',
    product: 'Vitamin C Serum',
    shopper: 'Perplexity',
    customer: 'Returning customers',
    shouldBe: 3399,
    website: 3399,
    agent: 3399,
    outcome: 'match',
    note: 'Returning-customer price matched.',
    durationS: 41,
  },
  {
    id: 'r10',
    at: '2026-12-12T21:14:00Z',
    product: 'Holiday Gift Set',
    shopper: 'Website',
    customer: 'New customers',
    shouldBe: 3199,
    website: 3199,
    agent: 3199,
    outcome: 'match',
    note: 'Retest of the fix: prices match.',
    durationS: 52,
  },
  {
    id: 'r9',
    at: '2026-12-11T16:30:00Z',
    product: 'Holiday Gift Set',
    shopper: 'ChatGPT',
    customer: 'New customers',
    shouldBe: 3199,
    website: 3199,
    agent: 3999,
    outcome: 'mismatch',
    note: 'The AI agent missed the 20% new-customer code.',
    durationS: 47,
  },
  {
    id: 'r8',
    at: '2026-12-10T14:02:00Z',
    product: 'Daily Moisturizer',
    shopper: 'Gemini',
    customer: 'New customers',
    shouldBe: 2400,
    website: 2400,
    agent: 2400,
    outcome: 'match',
    note: 'Free shipping applied on both paths.',
    durationS: 33,
  },
  {
    id: 'r7',
    at: '2026-12-08T11:47:00Z',
    product: 'Holiday Gift Set',
    shopper: 'Claude',
    customer: 'New customers',
    shouldBe: 3199,
    website: 3199,
    agent: 3999,
    outcome: 'mismatch',
    note: 'Agent checkout ignored the welcome offer.',
    durationS: 44,
  },
  {
    id: 'r6',
    at: '2026-12-06T09:20:00Z',
    product: 'Hand Cream Travel Size',
    shopper: 'Perplexity',
    customer: 'Returning customers',
    shouldBe: 1200,
    website: 1200,
    agent: 1200,
    outcome: 'match',
    note: 'Prices match.',
    durationS: 29,
  },
  {
    id: 'r5',
    at: '2026-12-04T15:55:00Z',
    product: 'Vitamin C Serum',
    shopper: 'ChatGPT',
    customer: 'New customers',
    shouldBe: 2719,
    website: 2719,
    agent: 3399,
    outcome: 'mismatch',
    note: 'First sign of the gap: the agent saw the full price.',
    durationS: 49,
  },
  {
    id: 'r4',
    at: '2026-12-02T13:12:00Z',
    product: 'Daily Moisturizer',
    shopper: 'Website',
    customer: 'Returning customers',
    shouldBe: 2400,
    website: 2400,
    agent: 2400,
    outcome: 'match',
    note: 'Prices match.',
    durationS: 31,
  },
  {
    id: 'r3',
    at: '2026-11-29T10:03:00Z',
    product: 'Holiday Gift Set',
    shopper: 'Gemini',
    customer: 'New customers',
    shouldBe: 3199,
    website: 3199,
    agent: 3199,
    outcome: 'blocked',
    note: "The store's bot check stopped the agent before checkout.",
    durationS: 18,
  },
]

export type FixStatus = 'awaiting' | 'approved' | 'live' | 'rejected' | 'failed'

export type FixStep = { at: string; label: string; detail: string; ok: boolean }

export type DemoFix = {
  id: string
  title: string
  status: FixStatus
  openedAt: string
  /** What the fix changes, in one line. */
  change: string
  /** Who proposed it and where (labels only; no real links). */
  source: string
  /** Agent price before and after for the affected customers, in cents. */
  before: number
  after: number
  steps: FixStep[]
}

/** Past and current fixes, newest first. */
export const DEMO_FIXES: DemoFix[] = [
  {
    id: 'f4',
    title: 'Apply the new-customer code at agent checkout',
    status: 'approved',
    openedAt: '2026-12-11T16:31:00Z',
    change: 'Checkout API now applies WELCOME20 when the shopper is new, on every path.',
    source: 'Repair agent · branch fix/welcome-offer',
    before: 3999,
    after: 3199,
    steps: [
      {
        at: '2026-12-11T16:31:00Z',
        label: 'Problem found',
        detail: 'AI agent paid $39.99; new customers should pay $31.99.',
        ok: true,
      },
      {
        at: '2026-12-11T16:40:00Z',
        label: 'First try',
        detail:
          'Applied the discount to every shopper. Returning customers got it too, so it failed.',
        ok: false,
      },
      {
        at: '2026-12-12T20:58:00Z',
        label: 'Second try',
        detail: 'Discount limited to new customers on the agent checkout path.',
        ok: true,
      },
      {
        at: '2026-12-12T21:14:00Z',
        label: 'Tested on a copy',
        detail: 'Preview store: new $31.99, returning $39.99 on both paths.',
        ok: true,
      },
      {
        at: '2026-12-12T21:20:00Z',
        label: 'You approved',
        detail: 'Sent to release review. Your live store is unchanged until someone releases it.',
        ok: true,
      },
    ],
  },
  {
    id: 'f3',
    title: 'Show free shipping to AI agents',
    status: 'live',
    openedAt: '2026-11-21T09:12:00Z',
    change: 'Shipping rules are now included in the product feed agents read.',
    source: 'Repair agent · branch fix/agent-shipping',
    before: 2900,
    after: 2400,
    steps: [
      {
        at: '2026-11-21T09:12:00Z',
        label: 'Problem found',
        detail: 'Agents added $5.00 shipping the website waives over $20.',
        ok: true,
      },
      {
        at: '2026-11-21T09:30:00Z',
        label: 'Tested on a copy',
        detail: 'Free shipping applied on both paths.',
        ok: true,
      },
      {
        at: '2026-11-21T10:02:00Z',
        label: 'You approved',
        detail: 'Sent to release review.',
        ok: true,
      },
      {
        at: '2026-11-22T15:00:00Z',
        label: 'Released',
        detail: 'Your team released it to the live store.',
        ok: true,
      },
    ],
  },
  {
    id: 'f2',
    title: 'Remove a stale price from the agent feed',
    status: 'rejected',
    openedAt: '2026-11-14T12:44:00Z',
    change: 'Proposed deleting the cached price list instead of refreshing it.',
    source: 'Repair agent · branch fix/stale-feed',
    before: 1500,
    after: 1200,
    steps: [
      {
        at: '2026-11-14T12:44:00Z',
        label: 'Problem found',
        detail: 'Agents quoted last month’s $15.00 price for Hand Cream.',
        ok: true,
      },
      {
        at: '2026-11-14T13:10:00Z',
        label: 'Tested on a copy',
        detail: 'Prices matched, but the change touched files outside pricing.',
        ok: true,
      },
      {
        at: '2026-11-14T16:25:00Z',
        label: 'You rejected',
        detail: 'Too broad. A narrower fix replaced it the next day.',
        ok: false,
      },
    ],
  },
  {
    id: 'f1',
    title: 'Honor the loyalty price for returning agents',
    status: 'failed',
    openedAt: '2026-11-03T08:05:00Z',
    change: 'Tried to read the loyalty tier from the agent session.',
    source: 'Repair agent · branch fix/loyalty-tier',
    before: 3999,
    after: 3999,
    steps: [
      {
        at: '2026-11-03T08:05:00Z',
        label: 'Problem found',
        detail: 'Returning customers lost their loyalty price through agents.',
        ok: true,
      },
      {
        at: '2026-11-03T08:41:00Z',
        label: 'Tested on a copy',
        detail: 'Prices still differed after the change.',
        ok: false,
      },
      {
        at: '2026-11-03T08:42:00Z',
        label: 'Stopped',
        detail: 'Handed back to your team: the store needs a setting change, not code.',
        ok: false,
      },
    ],
  },
]
