import { DEFAULT_PRODUCT_IDS, DEMO_CATALOG } from '@/lib/onboarding/demoCatalog'
import type { OfferRule, Setup } from '@/lib/onboarding/workspace'

export const MARKETS = [
  { code: 'US', name: 'United States', currency: 'USD' },
  { code: 'CA', name: 'Canada', currency: 'CAD' },
  { code: 'GB', name: 'United Kingdom', currency: 'GBP' },
  { code: 'DE', name: 'Germany', currency: 'EUR' },
  { code: 'FR', name: 'France', currency: 'EUR' },
  { code: 'AU', name: 'Australia', currency: 'AUD' },
  { code: 'JP', name: 'Japan', currency: 'JPY' },
] as const

export const CURRENCIES = ['USD', 'CAD', 'GBP', 'EUR', 'AUD', 'JPY'] as const

export function marketName(code: string): string {
  return MARKETS.find((m) => m.code === code)?.name ?? code
}

export const AUDIENCES: { value: OfferRule['appliesTo']; label: string }[] = [
  { value: 'new', label: 'New customers' },
  { value: 'returning', label: 'Returning customers' },
  { value: 'everyone', label: 'Everyone' },
]

export const COHORTS: { value: Setup['cohorts'][number]; label: string; note: string }[] = [
  {
    value: 'new',
    label: 'New customers',
    note: 'First-time shoppers. Usually the ones a welcome offer is for.',
  },
  {
    value: 'returning',
    label: 'Returning customers',
    note: 'The control. Catches a fix that hands the new-customer discount to everyone.',
  },
]

/** The rule every new setup starts with, so the merchant edits instead of writing. */
export const FIRST_ORDER_OFFER: OfferRule = {
  id: 'offer-first-order',
  label: '20% off first orders, free standard shipping',
  appliesTo: 'new',
  percentOff: 20,
  freeShipping: true,
}

export function defaultSetup(): Setup {
  return {
    products: DEMO_CATALOG.filter((p) => DEFAULT_PRODUCT_IDS.includes(p.id)).map((p) => ({
      id: p.id,
      name: p.name,
    })),
    offers: [FIRST_ORDER_OFFER],
    cohorts: ['new', 'returning'],
    market: 'US',
    currency: 'USD',
    schedule: 'manual',
  }
}

let counter = 0

export function newOffer(): OfferRule {
  counter += 1

  return {
    id: `offer-${Date.now().toString(36)}-${counter}`,
    label: '',
    appliesTo: 'everyone',
    freeShipping: false,
  }
}

/** One line a merchant can check at a glance: who gets what. */
export function describeOffer(rule: OfferRule): string {
  const who = AUDIENCES.find((a) => a.value === rule.appliesTo)?.label ?? 'Everyone'
  const parts = [
    rule.percentOff ? `${rule.percentOff}% off` : undefined,
    rule.freeShipping ? 'free standard shipping' : undefined,
  ].filter(Boolean)

  return `${who}: ${parts.length ? parts.join(', ') : 'full price, paid shipping'}`
}

export const STEPS = ['Products', 'Offers', 'Customers and markets', 'Review'] as const

/** What still blocks each screen, or `undefined` when it is ready. */
export function stepProblem(step: number, setup: Setup): string | undefined {
  if (step === 0 && setup.products.length === 0) {
    return 'Choose at least one product.'
  }
  if (step === 1) {
    if (setup.offers.length === 0) {
      return 'Add at least one offer.'
    }
    if (setup.offers.some((o) => o.label.trim() === '')) {
      return 'Give every offer a short description.'
    }
  }
  if (step === 2 && setup.cohorts.length === 0) {
    return 'Choose at least one customer type.'
  }

  return undefined
}
