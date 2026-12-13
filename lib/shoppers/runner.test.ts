import { describe, expect, it } from 'vitest';
import type { Quote } from '../contract/types';
import { createShopperRunner } from './runner';

const q = (line: number): Quote => ({
  variant: 'LUMA-100', quantity: 1, currency: 'USD', base_cents: 3999, discount_cents: 3999 - line,
  line_cents: line, shipping_cents: 0, tax_included: false, next_action: 'review_cart',
});
const item = { variant: 'LUMA-100', quantity: 1, currency: 'USD', base_cents: 3999 };
const req = { targetRevision: 'B1', target: 'sample:store:B1', cohorts: ['new' as const], item };

const base = {
  browser: async () => ({}) as any,
  model: () => ({}) as any,
  resolveTarget: () => 'http://store',
};

describe('shopper runner', () => {
  it('retries a transient failure once in a new session and logs both attempts', async () => {
    let calls = 0;
    const run = createShopperRunner({
      ...base,
      paths: {
        browser: async () => (++calls === 1 ? { quote: null, revision: 'B1', steps: [], blocked_at: 'open_product', error: 'net' } : { quote: q(3199), revision: 'B1', steps: [] }),
        agent: async () => ({ quote: q(3999), revision: 'B1', reported_line_cents: 3999, final_text: '', tool_calls: [], model_id: 'm' }),
      },
    });
    const r = await run(req);
    expect(calls).toBe(2);
    expect(r.observed.new?.browser?.line_cents).toBe(3199);
    expect(r.attempts.filter((a) => a.path === 'browser')).toHaveLength(2);
  });

  it('puts screenshot refs in the evidence and names the model and browser used', async () => {
    const run = createShopperRunner({
      ...base,
      paths: {
        browser: async () => ({ quote: q(3199), revision: 'B1', steps: [{ step: 'read_cart', at: 't', evidence_ref: 'evidence:abc.png' }] }),
        agent: async () => ({ quote: q(3999), revision: 'B1', reported_line_cents: 3999, final_text: '', tool_calls: [], model_id: 'anthropic/claude-sonnet-5.5' }),
      },
    });
    const r = await run(req);
    expect(r.observed.new?.evidence_refs).toContain('evidence:abc.png');
    expect(r.execution).toMatchObject({ agent_model: 'anthropic/claude-sonnet-5.5', browser: 'chromium' });
  });

  it('labels each saved screenshot with its target, cohort and step', async () => {
    const labels: string[] = [];
    const run = createShopperRunner({
      ...base,
      saveEvidence: async (label) => {
        labels.push(label);
        return 'evidence:x.png';
      },
      paths: {
        browser: async (i) => {
          await i.saveEvidence!('read_cart', Buffer.from('png'));
          return { quote: q(3199), revision: 'B1', steps: [] };
        },
        agent: async () => ({ quote: q(3999), revision: 'B1', reported_line_cents: 3999, final_text: '', tool_calls: [], model_id: 'm' }),
      },
    });
    await run(req);
    expect(labels).toEqual(['sample:store:B1:new:read_cart']);
  });

  it('gives up after one retry and reports the path as unavailable', async () => {
    const run = createShopperRunner({
      ...base,
      paths: {
        browser: async () => ({ quote: null, revision: null, steps: [], blocked_at: 'open_product', error: 'down' }),
        agent: async () => ({ quote: q(3999), revision: 'B1', reported_line_cents: 3999, final_text: '', tool_calls: [], model_id: 'm' }),
      },
    });
    const r = await run(req);
    expect(r.observed.new?.browser).toBeNull();
    expect(r.attempts.filter((a) => a.path === 'browser')).toHaveLength(2);
  });

  it('reports a served revision that differs from the target', async () => {
    const run = createShopperRunner({
      ...base,
      paths: {
        browser: async () => ({ quote: q(3199), revision: 'B1', steps: [] }),
        agent: async () => ({ quote: q(3199), revision: 'B2', reported_line_cents: 3199, final_text: '', tool_calls: [], model_id: 'm' }),
      },
    });
    const r = await run(req);
    expect(r.observedRevision).toEqual({ browser: 'B1', agent_tool: 'B2' });
  });
});
