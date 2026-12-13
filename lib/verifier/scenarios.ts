import type { Cohort } from '../contract/types';
import { HOLIDAY_1, type Item, type OfferPolicy } from './policy';

// Scenario = the approved rule (merchant policy, config) + catalog facts read from the store at run time.
// Expected outcomes are derived from these, never from either shopper's output (PRD p.6).

export interface Scenario {
  policy: OfferPolicy;
  item: Item;
  primary: Cohort[];
  intake: { merchant: string; scenarioKind: string; ruleKey: string; variantLabel: string };
}

/** What the catalog said about the tested variant when the run started. Frozen for every retest. */
export interface CatalogSnapshot {
  revision: string;
  variant: string;
  size_ml: number;
  list_price_cents: number;
  in_stock: boolean;
  currency: string;
}

/** Approved offer policies by snapshot id. Policy is merchant-approved config, not store output. */
const POLICIES: Record<string, { scenario: string; policy: OfferPolicy; ruleKey: string }> = {
  [HOLIDAY_1.id]: { scenario: 'holiday_offer', policy: HOLIDAY_1, ruleKey: 'holiday' },
};

interface CatalogFeed {
  revision?: string;
  currency?: string;
  products?: Array<{ variants?: Array<{ id: string; size_ml: number; list_price_cents: number; in_stock: boolean }> }>;
}

export function snapshotFrom(catalog: CatalogFeed, variant: string): CatalogSnapshot | null {
  const v = (catalog.products ?? []).flatMap((p) => p.variants ?? []).find((x) => x.id === variant);
  if (!v || !Number.isInteger(v.list_price_cents)) return null;
  return {
    revision: catalog.revision ?? 'unknown',
    variant: v.id,
    size_ml: v.size_ml,
    list_price_cents: v.list_price_cents,
    in_stock: v.in_stock,
    currency: catalog.currency ?? 'unknown',
  };
}

/** True when two snapshots describe the same comparable conditions. */
export const sameSnapshot = (a: CatalogSnapshot | null, b: CatalogSnapshot | null) =>
  !!a && !!b && a.revision === b.revision && a.list_price_cents === b.list_price_cents && a.in_stock === b.in_stock && a.currency === b.currency;

export function loadScenario(
  req: { scenario: string; snapshot: string; variant: string; quantity: number; currency: string; store_ref: string },
  catalog: CatalogFeed,
): { scenario: Scenario; snapshot: CatalogSnapshot } | null {
  const approved = POLICIES[req.snapshot];
  if (!approved || approved.scenario !== req.scenario) return null;
  const snap = snapshotFrom(catalog, req.variant);
  if (!snap || snap.currency !== req.currency || req.currency !== approved.policy.currency) return null;
  return {
    snapshot: snap,
    scenario: {
      policy: approved.policy,
      item: { variant: snap.variant, quantity: req.quantity, currency: snap.currency, base_cents: snap.list_price_cents },
      primary: approved.policy.discountCohorts,
      intake: {
        merchant: req.store_ref.split(':').pop() ?? req.store_ref,
        scenarioKind: 'offer',
        ruleKey: approved.ruleKey,
        variantLabel: `${snap.size_ml} ml`,
      },
    },
  };
}
