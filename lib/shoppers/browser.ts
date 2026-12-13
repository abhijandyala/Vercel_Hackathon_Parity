import type { Browser, Page } from 'playwright';
import type { Cohort, Quote } from '../contract/types';
import type { Item } from '../verifier/policy';

// Path A: Person 1's visible storefront (/sample-store), driven with visible controls in a fresh,
// isolated browser context (PRD p.7). Markup per docs/sample-store-B1.md on person-1.
// Stops at "Review cart": never orders or pays.

export interface BrowserShopperInput {
  browser: Browser;
  storeUrl: string;
  cohort: Cohort;
  item: Item;
  stepTimeoutMs?: number;
  /** Stores a screenshot of a decisive step and returns an evidence ref. */
  saveEvidence?: (step: string, png: Buffer) => Promise<string>;
}

export type BrowserStep = 'open_store' | 'choose_shopper' | 'select_variant' | 'add_to_cart' | 'read_cart';

export interface BrowserShopperResult {
  quote: Quote | null;
  revision: string | null;
  steps: Array<{ step: BrowserStep; at: string; evidence_ref?: string }>;
  blocked_at?: BrowserStep;
  error?: string;
}

/** The store shows "Revision B1" (or P0, P1 …) on every page. */
async function revisionOf(page: Page): Promise<string | null> {
  const text = await page.getByText(/^\s*Revision\s+\S+\s*$/).first().textContent({ timeout: 2000 }).catch(() => null);
  return text?.trim().split(/\s+/)[1] ?? null;
}

export async function runBrowserShopper(input: BrowserShopperInput): Promise<BrowserShopperResult> {
  const context = await input.browser.newContext(); // fresh session = isolated cart
  const page = await context.newPage();
  page.setDefaultTimeout(input.stepTimeoutMs ?? 10_000);
  const steps: BrowserShopperResult['steps'] = [];
  let current: BrowserStep = 'open_store';
  let revision: string | null = null;

  const step = async (name: BrowserStep, fn: () => Promise<void>, decisive = false) => {
    current = name;
    await fn();
    const evidence_ref =
      decisive && input.saveEvidence ? await input.saveEvidence(name, await page.screenshot({ fullPage: true, mask: [page.locator('[data-pii]')] })) : undefined;
    steps.push({ step: name, at: new Date().toISOString(), ...(evidence_ref ? { evidence_ref } : {}) });
  };

  try {
    await step('open_store', async () => {
      await page.goto(new URL('/sample-store', input.storeUrl).toString());
      revision = await revisionOf(page);
    });
    // Switching shopper starts a fresh, empty cart in the store.
    await step('choose_shopper', () => page.locator(`input[name="shopper"][value="${input.cohort}"]`).check());
    await step('select_variant', () => page.locator(`input[name="variant"][value="${input.item.variant}"]`).check(), true);
    await step('add_to_cart', async () => {
      await page.locator('select[name="quantity"]').selectOption(String(input.item.quantity));
      await page.getByRole('button', { name: 'Add to cart' }).click();
      await page.locator('dl[data-variant]').waitFor();
    });

    let quote: Quote | null = null;
    await step(
      'read_cart',
      async () => {
        const cart = page.locator('dl[data-variant]');
        const cents = async (field: string) => Number(await cart.locator(`[data-field="${field}"]`).getAttribute('data-cents'));
        const lineLabel = (await cart.locator('dt').first().textContent()) ?? '';
        const market = (await page.locator('select[name="market"]').inputValue()) ?? '';
        const taxText = (await cart.locator('dt', { hasText: /^Tax$/ }).locator('xpath=following-sibling::dd[1]').textContent()) ?? '';
        quote = {
          variant: (await cart.getAttribute('data-variant')) ?? '',
          quantity: Number(/×\s*(\d+)/.exec(lineLabel)?.[1] ?? NaN),
          currency: market.split('-')[1] ?? '',
          base_cents: await cents('base_cents'),
          discount_cents: await cents('discount_cents'),
          line_cents: await cents('line_cents'),
          shipping_cents: await cents('shipping_cents'),
          tax_included: !/not included/i.test(taxText),
          next_action: (await page.locator('[data-next-action]').getAttribute('data-next-action')) ?? '',
        };
        revision = (await revisionOf(page)) ?? revision;
      },
      true,
    );
    return { quote, revision, steps };
  } catch (e) {
    return { quote: null, revision, steps, blocked_at: current, error: e instanceof Error ? e.message.split('\n')[0] : String(e) };
  } finally {
    await context.close();
  }
}
