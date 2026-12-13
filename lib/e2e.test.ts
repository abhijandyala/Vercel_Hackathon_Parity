import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MockLanguageModelV4 } from 'ai/test';
import { chromium, type Browser } from 'playwright';
import type { Server } from 'node:http';
import type { Envelope, PreviewReadyData } from './contract/types';
import { MemoryBoard } from './board/memory';
import { startMockStore, type StoreMode } from './testing/mock-store';
import { createShopperRunner } from './shoppers/runner';
import { evaluate } from './verifier/evaluate';
import { intake } from './verifier/intake';
import { HOLIDAY_1 } from './verifier/policy';
import { retest } from './verifier/retest';

// The PRD's "ready to hand off" bar (p.10), end to end with a real browser and the mock store:
// replay the same failure twice and show one task, reject the blanket fix, accept the narrow preview.

const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } };

/** A faithful scripted agent: calls quote_cart, then reports what the tool returned. */
const faithfulAgent = () =>
  new MockLanguageModelV4({
    doGenerate: async ({ prompt }) => {
      const toolResult = JSON.stringify(prompt).match(/\\"line_cents\\":(\d+)/);
      if (!toolResult) {
        return {
          content: [{ type: 'tool-call', toolCallId: 'c1', toolName: 'quote_cart', input: '{"variant":"LUMA-100","quantity":1}' }],
          finishReason: { unified: 'tool-calls', raw: undefined },
          usage,
          warnings: [],
        };
      }
      return { content: [{ type: 'text', text: `QUOTED_LINE_CENTS: ${toolResult[1]}` }], finishReason: { unified: 'stop', raw: undefined }, usage, warnings: [] };
    },
  });

const item = { variant: 'LUMA-100', quantity: 1, currency: 'USD', base_cents: 3999 };
const stores: Partial<Record<StoreMode, { url: string; server: Server }>> = {};
let browser: Browser;

beforeAll(async () => {
  for (const m of ['B1', 'P0', 'P1', 'BW'] as const) stores[m] = await startMockStore(m);
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser.close();
  for (const s of Object.values(stores)) s!.server.close();
});

const runner = () =>
  createShopperRunner({
    browser: async () => browser,
    model: () => faithfulAgent(),
    resolveTarget: (target) => stores[target.split(':').pop() as StoreMode]!.url,
  });

const preview = (rev: 'P0' | 'P1', attempt: string): Envelope<'preview.ready', PreviewReadyData> => ({
  version: '1.0',
  event_id: `pv-${rev}`,
  case_id: 'LUMA-01',
  run_id: 'R1',
  kind: 'preview.ready',
  owner: 3,
  at: '2026-12-13T20:04:00Z',
  data: {
    thread_ref: 'will-be-set',
    attempt,
    source_revision: 'B1',
    preview_revision: rev,
    isolated_target: `sample:preview:${rev}`,
    changed_scope: 'Isolated agent quote promotion calculation only',
    artifact_ref: `sample:factory:${attempt}`,
    rollback_ref: `sample:discard:${rev}`,
    parent_run_id: 'R1',
  },
});

describe('end to end: LUMA-01', () => {
  it('finds the B1 defect, opens one task, rejects P0 and accepts P1', async () => {
    const run = runner();
    const board = new MemoryBoard();
    const base = { policy: HOLIDAY_1, item, cohorts: ['new', 'returning'] as const, primary: ['new' as const] };
    const shopB1 = async () => {
      const r = await run({ targetRevision: 'B1', target: 'sample:store:B1', cohorts: ['new', 'returning'], item });
      return evaluate({ ...base, cohorts: [...base.cohorts], targetRevision: 'B1', observed: r.observed, observedRevision: r.observedRevision });
    };

    const [a1, a2] = [await shopB1(), await shopB1()];
    expect(a1.status).toBe('fail');
    expect(a1.reason).toBe('missing_promotion');
    expect(a1.first_divergence).toMatchObject({ cohort: 'new', field: 'discount_cents' });

    const ctx = {
      case_id: 'LUMA-01', run_id: 'R1', merchant: 'luma', scenarioKind: 'offer', ruleKey: 'holiday', policyId: 'HOLIDAY-1',
      market: 'US', variant: 'LUMA-100', variantLabel: '100 ml', revision: 'B1', channel: 'parity', now: () => new Date().toISOString(),
    };
    const opened = await intake(board, [a1, a2], ctx);
    expect(opened.action).toBe('created');
    // replay the same failure: still one task
    expect((await intake(board, [await shopB1(), await shopB1()], { ...ctx, run_id: 'R1b' })).action).toBe('updated');
    expect(board.tasks).toHaveLength(1);

    const deps = { board, runShoppers: run, ...base, cohorts: [...base.cohorts], scenario: 'holiday_offer', newRunId: () => `R-${Math.random().toString(36).slice(2, 6)}`, now: () => new Date().toISOString() };
    const withThread = (p: Envelope<'preview.ready', PreviewReadyData>) => ({ ...p, data: { ...p.data, thread_ref: opened.thread_ref! } });

    const p0 = await retest(deps, withThread(preview('P0', 'A1')));
    expect(p0.event.data).toMatchObject({ status: 'fail', control_status: 'fail', reason: 'overbroad_promotion' });

    const p1 = await retest(deps, withThread(preview('P1', 'A2')));
    expect(p1.event.data).toMatchObject({ status: 'pass', control_status: 'pass', reason: 'verified_for_tested_scope' });

    const thread = board.replies.filter((r) => r.threadId === opened.thread_ref);
    expect(thread).toHaveLength(3);
    expect(thread[0].text).toMatch(/^Reproduced again \(R1b on B1\)/);
    expect(thread[1].text).toMatch(/Independent retest .* of P0[\s\S]*FAIL \(overbroad_promotion\)/);
    expect(thread[2].text).toMatch(/Independent retest .* of P1[\s\S]*PASS \(verified_for_tested_scope\)/);
  }, 60_000);

  it('BW: both shoppers agree on $39.99 and both fail the policy', async () => {
    const r = await runner()({ targetRevision: 'BW', target: 'sample:luma:BW', cohorts: ['new', 'returning'], item });
    const v = evaluate({ policy: HOLIDAY_1, item, cohorts: ['new', 'returning'], primary: ['new'], targetRevision: 'BW', observed: r.observed, observedRevision: r.observedRevision });
    expect(r.observed.new?.browser?.line_cents).toBe(3999);
    expect(r.observed.new?.agent_tool?.line_cents).toBe(3999);
    expect(v.first_divergence).toBeNull(); // zero gap between the shoppers
    expect(v.status).toBe('fail');
    expect(v.failed_checks.map((c) => c.id)).toEqual(expect.arrayContaining(['new.browser.discount_cents', 'new.agent_tool.discount_cents']));
  }, 60_000);
});
