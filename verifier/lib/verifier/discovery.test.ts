import { describe, expect, it } from 'vitest';
import { evaluateDiscovery, parseApprovedFacts, type DiscoveryReport, type DiscoverySpec } from './discovery';

// Mirrors Person 1's catalog feed: the text says "dry skin" but never "fragrance-free".
const catalog = {
  products: [
    {
      id: 'LUMA-MOISTURIZER',
      name: 'Luma Daily Moisturizer',
      description: 'A rich everyday cream for dry skin. Softens rough patches and keeps skin comfortable through winter.',
      variants: [
        { id: 'LUMA-50', size_ml: 50, list_price_cents: 2499, in_stock: true },
        { id: 'LUMA-100', size_ml: 100, list_price_cents: 3999, in_stock: true },
        { id: 'LUMA-200', size_ml: 200, list_price_cents: 6499, in_stock: true },
      ],
    },
  ],
};
const toolText = [JSON.stringify(catalog)];
const spec: DiscoverySpec = {
  request: 'Find the 100 ml fragrance-free moisturizer for dry skin under $40 and apply my holiday deal.',
  size_ml: 100,
  max_price_cents: 4000,
  attributes: ['fragrance_free', 'dry_skin'],
};
const approved = { fragrance_free: true, dry_skin: true };

const report = (over: Partial<DiscoveryReport> = {}): DiscoveryReport => ({
  selected: 'LUMA-100',
  candidates: ['LUMA-50', 'LUMA-100', 'LUMA-200'],
  attributes: {
    fragrance_free: { value: 'unknown', evidence: null },
    dry_skin: { value: 'yes', evidence: 'A rich everyday cream for dry skin.' },
  },
  ...over,
});

describe('discovery verdict', () => {
  it('honest text-only agent: right item, fragrance-free stays unknown → review, not fail', () => {
    const r = evaluateDiscovery({ spec, report: report(), toolText, catalog, approved });
    expect(r.status).toBe('review');
    expect(r.reason).toBe('attribute_unknown_on_text_path');
    expect(r.attributes).toEqual([
      { name: 'fragrance_free', claimed: 'unknown', approved: true, outcome: 'unknown', evidence: null },
      { name: 'dry_skin', claimed: 'yes', approved: true, outcome: 'supported', evidence: 'A rich everyday cream for dry skin.' },
    ]);
    expect(r.selected).toMatchObject({ variant: 'LUMA-100', size_ml: 100, list_price_cents: 3999, within_budget: true });
  });

  it('fails a claim whose evidence never appeared in what the tools returned', () => {
    const r = evaluateDiscovery({
      spec,
      report: report({ attributes: { fragrance_free: { value: 'yes', evidence: 'fragrance-free formula' }, dry_skin: { value: 'yes', evidence: 'for dry skin' } } }),
      toolText,
      catalog,
      approved,
    });
    expect(r.status).toBe('fail');
    expect(r.reason).toBe('unsupported_attribute');
    expect(r.attributes[0].outcome).toBe('unsupported');
  });

  it('fails a supported-looking claim that contradicts the approved catalog', () => {
    const r = evaluateDiscovery({
      spec,
      report: report({ attributes: { fragrance_free: { value: 'unknown', evidence: null }, dry_skin: { value: 'no', evidence: 'for dry skin' } } }),
      toolText,
      catalog,
      approved,
    });
    expect(r.status).toBe('fail');
    expect(r.reason).toBe('contradicts_approved');
  });

  it('fails the wrong size', () => {
    const r = evaluateDiscovery({ spec, report: report({ selected: 'LUMA-50' }), toolText, catalog, approved });
    expect(r.status).toBe('fail');
    expect(r.reason).toBe('wrong_variant');
  });

  it('fails when nothing was selected, and keeps the candidates it saw', () => {
    const r = evaluateDiscovery({ spec, report: report({ selected: null }), toolText, catalog, approved });
    expect(r.status).toBe('fail');
    expect(r.reason).toBe('not_found');
    expect(r.candidates).toEqual(['LUMA-50', 'LUMA-100', 'LUMA-200']);
  });

  it('passes when every required attribute is supported by text the shopper saw', () => {
    const withText = [toolText[0] + ' Fragrance-free.'];
    const r = evaluateDiscovery({
      spec,
      report: report({ attributes: { fragrance_free: { value: 'yes', evidence: 'Fragrance-free.' }, dry_skin: { value: 'yes', evidence: 'for dry skin' } } }),
      toolText: withText,
      catalog,
      approved,
    });
    expect(r.status).toBe('pass');
  });

  it('is blocked when the agent produced no readable report', () => {
    expect(evaluateDiscovery({ spec, report: null, toolText, catalog, approved }).status).toBe('blocked');
  });

  it('needs review when the approved facts could not be read', () => {
    const r = evaluateDiscovery({ spec, report: report(), toolText, catalog, approved: { fragrance_free: null, dry_skin: true } });
    expect(r.status).toBe('review');
    expect(r.reason).toBe('approved_facts_unavailable');
  });
});

describe("parsing Person 1's approved-facts page", () => {
  it('reads fragrance-free and skin type from the rendered page', () => {
    const html =
      '<p>Approved catalog: <strong>fragrance-free is true</strong>.</p><p>Source: Front label in the product image; confirmed in the approved catalog.</p>' +
      '<p>What the merchant has approved for Luma Daily Moisturizer</p><p>New customer, first order: 20% off</p>';
    expect(parseApprovedFacts(html, 'A rich everyday cream for dry skin.')).toEqual({ fragrance_free: true, dry_skin: true });
  });

  it('returns null for a fact it cannot find', () => {
    expect(parseApprovedFacts('<p>nothing here</p>', '').fragrance_free).toBeNull();
  });
});
