import type { Browser, Page } from 'playwright';
import type { Cohort, Quote } from '../contract/types';
import type { Item } from '../verifier/policy';

// Path A: the visible storefront, driven with visible controls in a fresh isolated context (PRD p.7).
// Selectors follow docs/contracts/storefront.md. Stops at the cart: never orders or pays.

export interface BrowserShopperInput {
  browser: Browser;
  storeUrl: string;
  cohort: Cohort;
  item: Item;
  stepTimeoutMs?: number;
  /** Stores a screenshot of a decisive step and returns an evidence ref. */
  saveEvidence?: (step: string, png: Buffer) => Promise<string>;
}

export type BrowserStep = 'open_product' | 'select_variant' | 'add_to_cart' | 'select_shipping' | 'read_cart';

export interface BrowserShopperResult {
  quote: Quote | null;
  revision: string | null;
  steps: Array<{ step: BrowserStep; at: string; evidence_ref?: string }>;
  blocked_at?: BrowserStep;
  error?: string;
}

const revisionOf = (page: Page) => page.locator('meta[name="parity-revision"]').getAttribute('content');

export async function runBrowserShopper(input: BrowserShopperInput): Promise<BrowserShopperResult> {
  const context = await input.browser.newContext(); // fresh cookies = isolated cart
  const page = await context.newPage();
  page.setDefaultTimeout(input.stepTimeoutMs ?? 10_000);
  const steps: BrowserShopperResult['steps'] = [];
  let current: BrowserStep = 'open_product';
  let revision: string | null = null;

  const step = async (name: BrowserStep, fn: () => Promise<void>, decisive = false) => {
    current = name;
    await fn();
    const evidence_ref = decisive && input.saveEvidence ? await input.saveEvidence(name, await page.screenshot({ mask: [page.locator('[data-pii]')] })) : undefined;
    steps.push({ step: name, at: new Date().toISOString(), ...(evidence_ref ? { evidence_ref } : {}) });
  };

  try {
    await step('open_product', async () => {
      await page.goto(new URL(`/products/luma-moisturizer?customer=${input.cohort}`, input.storeUrl).toString());
      revision = await revisionOf(page);
    });
    await step(
      'select_variant',
      () => page.locator(`[data-testid="variant-option"][data-variant="${input.item.variant}"]`).click(),
      true,
    );
    await step('add_to_cart', async () => {
      // The storefront contract has no quantity control yet; quantity > 1 is out of demo scope.
      if (input.item.quantity !== 1) throw new Error('quantity > 1 not supported by the storefront contract');
      await page.locator('[data-testid="add-to-cart"]').click();
      await page.waitForURL(/\/cart/);
    });
    await step('select_shipping', async () => {
      await page.locator('[data-testid="shipping-option"][data-method="standard"]').click();
      await page.locator('[data-testid="shipping-cents"]').waitFor();
    });

    let quote: Quote | null = null;
    await step(
      'read_cart',
      async () => {
        const line = page.locator('[data-testid="cart-line"]');
        const attr = async (name: string) => (await line.getAttribute(`data-${name}`)) ?? '';
        quote = {
          variant: await attr('variant'),
          quantity: Number(await attr('quantity')),
          currency: await attr('currency'),
          base_cents: Number(await attr('base-cents')),
          discount_cents: Number(await attr('discount-cents')),
          line_cents: Number(await attr('line-cents')),
          shipping_cents: Number(await page.locator('[data-testid="shipping-cents"]').getAttribute('data-cents')),
          tax_included: (await attr('tax-included')) === 'true',
          next_action: (await page.locator('[data-testid="next-action"]').getAttribute('data-action')) ?? '',
        };
        revision = (await revisionOf(page)) ?? revision;
      },
      true,
    );
    return { quote, revision, steps };
  } catch (e) {
    return { quote: null, revision, steps, blocked_at: current, error: e instanceof Error ? e.message : String(e) };
  } finally {
    await context.close();
  }
}
