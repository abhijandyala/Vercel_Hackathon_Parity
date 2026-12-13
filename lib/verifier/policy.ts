import type { Cohort, Quote } from '../contract/types';

/** An approved merchant rule. Expected outcomes are derived from this, never from either shopper's output. */
export interface OfferPolicy {
  id: string;
  market: string;
  currency: string;
  /** Cohorts eligible for the percentage discount. */
  discountCohorts: Cohort[];
  discountPercent: number;
  /** Standard shipping in cents per cohort. */
  standardShippingCents: Record<Cohort, number>;
  /** Next action a shopper should be offered at the cart quote. */
  nextAction: string;
  /** Promotion may legitimately apply only to some paths (PRD p.6 policy exception). Empty = all paths. */
  pathsOnly?: Array<'browser' | 'agent_tool'>;
}

export const HOLIDAY_1: OfferPolicy = {
  id: 'HOLIDAY-1',
  market: 'US',
  currency: 'USD',
  discountCohorts: ['new'],
  discountPercent: 20,
  standardShippingCents: { new: 0, returning: 500 },
  nextAction: 'review_cart',
};

export interface Item {
  variant: string;
  quantity: number;
  currency: string;
  base_cents: number; // unit price
}

/** Sample rounding rule: half up to the nearest cent. */
export function roundHalfUp(cents: number): number {
  return Math.floor(cents + 0.5);
}

export function expectedQuote(policy: OfferPolicy, item: Item, cohort: Cohort): Quote {
  const eligible = policy.discountCohorts.includes(cohort);
  // Same semantics as the store's quoteLine: base_cents is the merchandise total, discounted as a whole.
  const merchandise = item.base_cents * item.quantity;
  const discount = eligible ? roundHalfUp((merchandise * policy.discountPercent) / 100) : 0;
  return {
    variant: item.variant,
    quantity: item.quantity,
    currency: item.currency,
    base_cents: merchandise,
    discount_cents: discount,
    line_cents: merchandise - discount,
    shipping_cents: policy.standardShippingCents[cohort],
    tax_included: false,
    next_action: policy.nextAction,
  };
}
