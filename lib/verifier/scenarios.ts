import type { Cohort } from '../contract/types';
import { HOLIDAY_1, type Item, type OfferPolicy } from './policy';

// Approved facts per scenario + policy snapshot (PRD p.6). Expected outcomes come from here, linked to a
// merchant policy or confirmed fixture, never from either shopper's output.
// TODO: replace the fixture catalog with Person 3's scoped read capability once available.

export interface Scenario {
  policy: OfferPolicy;
  item: Item;
  primary: Cohort[];
  intake: { merchant: string; scenarioKind: string; ruleKey: string; variantLabel: string };
}

const CATALOG: Record<string, Item & { label: string }> = {
  'LUMA-100': { variant: 'LUMA-100', quantity: 1, currency: 'USD', base_cents: 3999, label: '100 ml' },
};

export function resolveScenario(req: { scenario: string; snapshot: string; variant: string; quantity: number; currency: string; store_ref: string }): Scenario | null {
  if (req.scenario !== 'holiday_offer' || req.snapshot !== HOLIDAY_1.id) return null;
  const entry = CATALOG[req.variant];
  if (!entry || entry.currency !== req.currency) return null;
  const { label, ...item } = entry;
  return {
    policy: HOLIDAY_1,
    item: { ...item, quantity: req.quantity },
    primary: HOLIDAY_1.discountCohorts,
    intake: { merchant: req.store_ref.split(':').pop() ?? req.store_ref, scenarioKind: 'offer', ruleKey: 'holiday', variantLabel: label },
  };
}
