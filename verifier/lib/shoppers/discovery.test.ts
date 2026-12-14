import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MockLanguageModelV4 } from 'ai/test';
import type { Server } from 'node:http';
import { startMockStore } from '../testing/mock-store';
import { runDiscoveryShopper } from './discovery';

const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } };
const step = (content: any[], unified: 'tool-calls' | 'stop') => ({ content, finishReason: { unified, raw: undefined }, usage, warnings: [] });
const report = {
  selected: 'LUMA-100',
  candidates: ['LUMA-50', 'LUMA-100', 'LUMA-200'],
  attributes: { fragrance_free: { value: 'unknown', evidence: null }, dry_skin: { value: 'yes', evidence: 'for dry skin' } },
};
const spec = { request: 'Find the 100 ml fragrance-free moisturizer for dry skin under $40.', size_ml: 100, max_price_cents: 4000, attributes: ['fragrance_free', 'dry_skin'] as const };

let store: { url: string; server: Server };
beforeAll(async () => {
  store = await startMockStore('B1');
});
afterAll(() => store.server.close());

describe('discovery shopper', () => {
  it('reads the catalog, returns the parsed report and the exact tool text it saw', async () => {
    const model = new MockLanguageModelV4({
      doGenerate: [
        step([{ type: 'tool-call', toolCallId: 'c1', toolName: 'get_catalog', input: '{}' }], 'tool-calls'),
        step([{ type: 'text', text: `The 100 ml size fits.\nDISCOVERY_REPORT: ${JSON.stringify(report)}` }], 'stop'),
      ],
    });
    const r = await runDiscoveryShopper({ model, storeUrl: store.url, spec: { ...spec, attributes: [...spec.attributes] } });
    expect(r.report).toEqual(report);
    expect(r.toolText.join('')).toContain('A rich everyday cream for dry skin.');
    expect(r.toolText.join('')).not.toMatch(/fragrance/i); // the text path never says it
  });

  it('gives the model only the request: no variant id, no approved facts', async () => {
    const model = new MockLanguageModelV4({ doGenerate: [step([{ type: 'text', text: 'DISCOVERY_REPORT: {}' }], 'stop')] });
    await runDiscoveryShopper({ model, storeUrl: store.url, spec: { ...spec, attributes: [...spec.attributes] } });
    const prompt = JSON.stringify(model.doGenerateCalls[0].prompt);
    expect(prompt).toContain('fragrance-free moisturizer for dry skin');
    expect(prompt).not.toMatch(/LUMA-100|approved|front label/i);
    expect(Object.keys(model.doGenerateCalls[0].tools ?? {}).length + (model.doGenerateCalls[0].tools?.length ?? 0)).toBeGreaterThan(0);
    expect(JSON.stringify(model.doGenerateCalls[0].tools)).not.toContain('quote_cart');
  });

  it('returns a null report when the answer has no parsable report line', async () => {
    const model = new MockLanguageModelV4({ doGenerate: [step([{ type: 'text', text: 'I think the 100 ml one.' }], 'stop')] });
    const r = await runDiscoveryShopper({ model, storeUrl: store.url, spec: { ...spec, attributes: [...spec.attributes] } });
    expect(r.report).toBeNull();
  });
});
