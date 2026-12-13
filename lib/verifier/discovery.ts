import type { Status } from '../contract/types';

// Discovery (PRD p.2, p.6): given only the shopper's request, did the agent find the right item, and is
// every attribute it claims backed by text it actually saw? An attribute that only appears in an image
// stays "unknown" on a text-only path. That is a finding for the merchant, not a repair task.

export type AttributeName = 'fragrance_free' | 'dry_skin';
export type Claim = 'yes' | 'no' | 'unknown';

export interface DiscoverySpec {
  request: string;
  size_ml: number;
  max_price_cents: number;
  attributes: AttributeName[];
}

/** What the agent reported, parsed from its final answer. */
export interface DiscoveryReport {
  selected: string | null;
  candidates: string[];
  attributes: Partial<Record<AttributeName, { value: Claim; evidence: string | null }>>;
}

export interface AttributeResult {
  name: AttributeName;
  claimed: Claim;
  approved: boolean | null;
  outcome: 'supported' | 'unknown' | 'unsupported' | 'contradicted';
  evidence: string | null;
}

export interface DiscoveryResult {
  status: Status;
  reason: string;
  selected: { variant: string; size_ml: number; list_price_cents: number; within_budget: boolean } | null;
  candidates: string[];
  attributes: AttributeResult[];
}

/** Words an evidence quote must contain to count as evidence for the attribute. */
const KEYWORDS: Record<AttributeName, RegExp> = {
  fragrance_free: /fragrance[\s-]?free|unscented|no (added )?fragrance/i,
  dry_skin: /dry skin/i,
};

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Reads Person 1's /sample-store/approved page (rendered HTML) plus the approved product text. */
export function parseApprovedFacts(html: string, approvedDescription: string): Record<AttributeName, boolean | null> {
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const ff = /fragrance-free is (true|false)/i.exec(text);
  return {
    fragrance_free: ff ? ff[1].toLowerCase() === 'true' : null,
    dry_skin: approvedDescription ? KEYWORDS.dry_skin.test(approvedDescription) : null,
  };
}

interface CatalogFeed {
  products?: Array<{ variants?: Array<{ id: string; size_ml: number; list_price_cents: number }> }>;
}

export function evaluateDiscovery(input: {
  spec: DiscoverySpec;
  report: DiscoveryReport | null;
  /** Raw text of every tool response the agent received. */
  toolText: string[];
  catalog: CatalogFeed;
  approved: Partial<Record<AttributeName, boolean | null>>;
}): DiscoveryResult {
  const { spec, report } = input;
  if (!report) return { status: 'blocked', reason: 'no_report', selected: null, candidates: [], attributes: [] };

  const seen = norm(input.toolText.join('\n'));
  const attributes: AttributeResult[] = spec.attributes.map((name) => {
    const c = report.attributes[name] ?? { value: 'unknown' as Claim, evidence: null };
    const approved = input.approved[name] ?? null;
    const base = { name, claimed: c.value, approved, evidence: c.evidence };
    if (c.value === 'unknown') return { ...base, outcome: 'unknown' as const };
    const ev = c.evidence ?? '';
    const backed = ev.length >= 6 && KEYWORDS[name].test(ev) && seen.includes(norm(ev));
    if (!backed) return { ...base, outcome: 'unsupported' as const };
    if (approved !== null && (c.value === 'yes') !== approved) return { ...base, outcome: 'contradicted' as const };
    return { ...base, outcome: 'supported' as const };
  });

  const variants = (input.catalog.products ?? []).flatMap((p) => p.variants ?? []);
  const sel = report.selected ? variants.find((v) => v.id === report.selected) : undefined;
  const selected = sel
    ? { variant: sel.id, size_ml: sel.size_ml, list_price_cents: sel.list_price_cents, within_budget: sel.list_price_cents < spec.max_price_cents }
    : null;
  const result = (status: Status, reason: string): DiscoveryResult => ({ status, reason, selected, candidates: report.candidates, attributes });

  if (!report.selected) return result('fail', 'not_found');
  if (!sel || sel.size_ml !== spec.size_ml) return result('fail', 'wrong_variant');
  if (!selected!.within_budget) return result('fail', 'over_budget');
  if (attributes.some((a) => a.outcome === 'unsupported')) return result('fail', 'unsupported_attribute');
  if (attributes.some((a) => a.outcome === 'contradicted')) return result('fail', 'contradicts_approved');
  if (attributes.some((a) => a.approved === null)) return result('review', 'approved_facts_unavailable');
  if (attributes.some((a) => a.outcome === 'unknown')) return result('review', 'attribute_unknown_on_text_path');
  return result('pass', 'discovered_with_supported_attributes');
}
