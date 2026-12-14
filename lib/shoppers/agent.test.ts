import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MockLanguageModelV4 } from 'ai/test';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { startMockStore } from '../testing/mock-store';
import { runAgentShopper } from './agent';

const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } };
const toolCall = (input: object, toolName = 'quote_cart') => ({
  content: [{ type: 'tool-call' as const, toolCallId: 'c1', toolName, input: JSON.stringify(input) }],
  finishReason: { unified: 'tool-calls' as const, raw: undefined },
  usage,
  warnings: [],
});
const text = (t: string) => ({
  content: [{ type: 'text' as const, text: t }],
  finishReason: { unified: 'stop' as const, raw: undefined },
  usage,
  warnings: [],
});
const model = (...steps: any[]) => new MockLanguageModelV4({ doGenerate: steps });

const item = { variant: 'LUMA-100', quantity: 1, currency: 'USD', base_cents: 3999 };
let store: { url: string; server: Server };
beforeAll(async () => {
  store = await startMockStore('B1');
});
afterAll(() => store.server.close());

describe('agent shopper (Path B)', () => {
  it('keeps the tool response separate from what the assistant reports', async () => {
    const r = await runAgentShopper({
      model: model(toolCall({ variant: 'LUMA-100', quantity: 1 }), text('It is $31.99 with the holiday deal.\nQUOTED_LINE_CENTS: 3199')),
      storeUrl: store.url,
      cohort: 'new',
      item,
    });
    expect(r.quote?.line_cents).toBe(3999); // B1 agent quote misses the promotion
    expect(r.quote?.discount_cents).toBe(0);
    expect(r.reported_line_cents).toBe(3199); // the assistant said something else
    expect(r.revision).toBe('B1');
  });

  it('binds the customer from the harness, not from the model', async () => {
    const r = await runAgentShopper({
      model: model(toolCall({ variant: 'LUMA-100', quantity: 1, customer: 'new' }), text('QUOTED_LINE_CENTS: 3999')),
      storeUrl: store.url,
      cohort: 'returning',
      item,
    });
    expect(r.quote?.shipping_cents).toBe(500); // returning customer's shipping, despite the model's claim
  });

  it('never puts the expected answer in the model context', async () => {
    const m = model(toolCall({ variant: 'LUMA-100', quantity: 1 }), text('QUOTED_LINE_CENTS: 3999'));
    await runAgentShopper({ model: m, storeUrl: store.url, cohort: 'new', item });
    const prompt = JSON.stringify(m.doGenerateCalls[0].prompt);
    expect(prompt).toContain('LUMA-100');
    expect(prompt).not.toMatch(/3199|31\.99|HOLIDAY-1|20%/);
  });

  it('returns no quote when the model never calls the tool', async () => {
    const r = await runAgentShopper({ model: model(text('Probably $39.99.\nQUOTED_LINE_CENTS: 3999')), storeUrl: store.url, cohort: 'new', item });
    expect(r.quote).toBeNull();
    expect(r.reported_line_cents).toBe(3999);
  });

  it('ignores calls to tools outside the allowlist', async () => {
    const r = await runAgentShopper({
      model: model(toolCall({ url: 'https://evil.example' }, 'fetch_url'), text('QUOTED_LINE_CENTS: 1')),
      storeUrl: store.url,
      cohort: 'new',
      item,
    });
    expect(r.quote).toBeNull();
  });

  it('retries a store request whose response never arrives', async () => {
    // The first quote request hangs (a dropped response); later ones are proxied to the mock store.
    let quoteRequests = 0;
    const flaky = createServer((req, res) => {
      if (req.url === '/api/sample-store/quote' && ++quoteRequests === 1) return;
      const chunks: Buffer[] = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => {
        const up = await fetch(new URL(req.url!, store.url), {
          method: req.method,
          headers: { 'content-type': 'application/json' },
          body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
        });
        res.writeHead(up.status, { 'content-type': 'application/json' }).end(await up.text());
      });
    });
    await new Promise<void>((r) => flaky.listen(0, '127.0.0.1', r));
    try {
      const r = await runAgentShopper({
        model: model(toolCall({ variant: 'LUMA-100', quantity: 1 }), text('QUOTED_LINE_CENTS: 3999')),
        storeUrl: `http://127.0.0.1:${(flaky.address() as AddressInfo).port}`,
        cohort: 'new',
        item,
        toolTimeoutMs: 300,
      });
      expect(quoteRequests).toBe(2);
      expect(r.error).toBeUndefined();
      expect(r.quote?.line_cents).toBe(3999);
    } finally {
      flaky.closeAllConnections();
      flaky.close();
    }
  });
});
