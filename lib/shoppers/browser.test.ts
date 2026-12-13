import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import type { Server } from 'node:http';
import { startMockStore } from '../testing/mock-store';
import { runBrowserShopper } from './browser';

const item = { variant: 'LUMA-100', quantity: 1, currency: 'USD', base_cents: 3999 };
let store: { url: string; server: Server };
let browser: Browser;

beforeAll(async () => {
  store = await startMockStore('B1');
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser.close();
  store.server.close();
});

describe('browser shopper (Path A)', () => {
  it('reaches the visible cart for an eligible new shopper', async () => {
    const r = await runBrowserShopper({ browser, storeUrl: store.url, cohort: 'new', item });
    expect(r.quote).toEqual({
      variant: 'LUMA-100',
      quantity: 1,
      currency: 'USD',
      base_cents: 3999,
      discount_cents: 800,
      line_cents: 3199,
      shipping_cents: 0,
      tax_included: false,
      next_action: 'review_cart',
    });
    expect(r.revision).toBe('B1');
    expect(r.steps.map((s) => s.step)).toEqual(['open_store', 'choose_shopper', 'select_variant', 'add_to_cart', 'read_cart']);
  }, 30_000);

  it('saves a screenshot of each decisive step and records its ref', async () => {
    const saved: Array<{ step: string; bytes: number }> = [];
    const r = await runBrowserShopper({
      browser, storeUrl: store.url, cohort: 'new', item,
      saveEvidence: async (step, png) => {
        saved.push({ step, bytes: png.length });
        return `evidence:test:${step}`;
      },
    });
    expect(saved.map((s) => s.step)).toEqual(['select_variant', 'read_cart']);
    expect(saved.every((s) => s.bytes > 1000)).toBe(true); // real PNGs
    expect(r.steps.filter((s) => s.evidence_ref).map((s) => s.evidence_ref)).toEqual(['evidence:test:select_variant', 'evidence:test:read_cart']);
  }, 30_000);

  it('sets the quantity with the visible control', async () => {
    const r = await runBrowserShopper({ browser, storeUrl: store.url, cohort: 'new', item: { ...item, quantity: 2 } });
    expect(r.quote).toMatchObject({ quantity: 2, base_cents: 7998, discount_cents: 1600, line_cents: 6398 });
  }, 30_000);

  it('uses a fresh, isolated cart per session', async () => {
    const [a, b] = await Promise.all([
      runBrowserShopper({ browser, storeUrl: store.url, cohort: 'new', item }),
      runBrowserShopper({ browser, storeUrl: store.url, cohort: 'returning', item }),
    ]);
    expect(a.quote?.line_cents).toBe(3199);
    expect(b.quote?.line_cents).toBe(3999);
    expect(b.quote?.shipping_cents).toBe(500);
  }, 30_000);

  it('records a blocked step instead of guessing when a control is missing', async () => {
    const r = await runBrowserShopper({ browser, storeUrl: store.url, cohort: 'new', item: { ...item, variant: 'LUMA-999' }, stepTimeoutMs: 1000 });
    expect(r.quote).toBeNull();
    expect(r.blocked_at).toBe('select_variant');
  }, 30_000);
});
