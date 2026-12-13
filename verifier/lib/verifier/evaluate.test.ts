import { describe, expect, it } from 'vitest';
import events from '../../fixtures/luma-01.events.json';
import type { CohortObservation, Quote, RunCheckedData } from '../contract/types';
import { compareCatalog, evaluate, toRunChecked, type EvaluateInput } from './evaluate';
import { HOLIDAY_1 } from './policy';

const item = { variant: 'LUMA-100', quantity: 1, currency: 'USD', base_cents: 3999 };
const fx = (i: number) => events[i].data as unknown as RunCheckedData;
const B1 = fx(1);
const P0 = fx(5);
const P1 = fx(8);

const input = (observed: EvaluateInput['observed'], extra: Partial<EvaluateInput> = {}): EvaluateInput => ({
  policy: HOLIDAY_1,
  item,
  cohorts: ['new', 'returning'],
  primary: ['new'],
  targetRevision: 'B1',
  observed,
  ...extra,
});

const clone = <T>(x: T): T => structuredClone(x);
const withAgent = (o: CohortObservation, patch: Partial<Quote>, reported?: number): CohortObservation => {
  const c = clone(o);
  c.agent_tool = { ...c.agent_tool!, ...patch };
  c.agent_reported_line_cents = reported ?? c.agent_tool.line_cents;
  return c;
};

describe('regression suite (PRD p.10)', () => {
  it('Baseline B1: fails the agent discount rule, control passes', () => {
    const r = evaluate(input(B1.observed));
    expect(r.status).toBe('fail');
    expect(r.control_status).toBe('pass');
    expect(r.reason).toBe('missing_promotion');
    expect(r.failed_checks.map((c) => c.id)).toContain('new.agent_tool.discount_cents');
    expect(r.coverage).toEqual(B1.coverage);
  });

  it('B1: names the first divergent field as the holiday adjustment at cart quote', () => {
    const r = evaluate(input(B1.observed));
    expect(r.first_divergence).toEqual({ cohort: 'new', field: 'discount_cents', browser: 800, agent_tool: 0 });
  });

  it('Good preview P1: passes the tested scope', () => {
    const r = evaluate(input(P1.observed, { targetRevision: 'P1' }));
    expect(r.status).toBe('pass');
    expect(r.control_status).toBe('pass');
    expect(r.reason).toBe('verified_for_tested_scope');
    expect(r.coverage).toEqual(P1.coverage);
  });

  it('Blanket discount P0: fails the control and calls it overbroad', () => {
    const r = evaluate(input(P0.observed, { targetRevision: 'P0' }));
    expect(r.status).toBe('fail');
    expect(r.control_status).toBe('fail');
    expect(r.reason).toBe('overbroad_promotion');
    expect(r.failed_checks.map((c) => c.id)).toContain('returning.agent_tool.discount_cents');
  });

  it('Equal and wrong: both eligible carts at 3,999 fail both paths, even with a zero gap', () => {
    const obs = clone(B1.observed);
    obs.new!.browser = { ...obs.new!.agent_tool! };
    const r = evaluate(input(obs));
    expect(r.status).toBe('fail');
    expect(r.first_divergence).toBeNull();
    const ids = r.failed_checks.map((c) => c.id);
    expect(ids).toContain('new.browser.discount_cents');
    expect(ids).toContain('new.agent_tool.discount_cents');
  });

  it('Wrong size: fails identity and suppresses the price comparison on that path', () => {
    const obs = clone(P1.observed);
    obs.new = withAgent(obs.new!, { variant: 'LUMA-50' });
    const r = evaluate(input(obs, { targetRevision: 'P1' }));
    expect(r.status).toBe('fail');
    expect(r.reason).toBe('wrong_variant');
    const agentChecks = r.checks.filter((c) => c.cohort === 'new' && c.path === 'agent_tool');
    expect(agentChecks.find((c) => c.gate === 'identity')?.status).toBe('fail');
    expect(agentChecks.some((c) => c.gate === 'rules')).toBe(false);
    expect(r.first_divergence).toEqual({ cohort: 'new', field: 'variant', browser: 'LUMA-100', agent_tool: 'LUMA-50' });
  });

  it('Expired preview: target changed is blocked, never a pass', () => {
    const r = evaluate(
      input(P1.observed, {
        targetRevision: 'P1',
        observedRevision: { browser: 'P1', agent_tool: 'P2' },
      }),
    );
    expect(r.status).toBe('blocked');
    expect(r.reason).toBe('target_mismatch');
  });

  it('Expired preview: unreachable cart is blocked and partial work is kept', () => {
    const obs = clone(P1.observed);
    obs.new!.agent_tool = null;
    const r = evaluate(input(obs, { targetRevision: 'P1' }));
    expect(r.status).toBe('blocked');
    expect(r.reason).toBe('path_unavailable');
    expect(r.coverage.blocked).toBe(1);
    expect(r.coverage.completed).toBe(1);
    // browser evidence for the blocked cohort is still evaluated
    expect(r.checks.some((c) => c.cohort === 'new' && c.path === 'browser' && c.gate === 'rules')).toBe(true);
  });

  it('Required plan: a valid handoff passes, an offered impossible action fails', () => {
    const plan = { ...HOLIDAY_1, nextAction: 'choose_selling_plan' };
    const handoff = clone(P1.observed);
    for (const c of ['new', 'returning'] as const) {
      handoff[c]!.browser!.next_action = 'choose_selling_plan';
      handoff[c]!.agent_tool!.next_action = 'choose_selling_plan';
    }
    expect(evaluate(input(handoff, { policy: plan, targetRevision: 'P1' })).status).toBe('pass');

    const impossible = clone(handoff);
    impossible.new!.agent_tool!.next_action = 'add_to_cart';
    const r = evaluate(input(impossible, { policy: plan, targetRevision: 'P1' }));
    expect(r.status).toBe('fail');
    expect(r.reason).toBe('impossible_next_action');
  });
});

describe('other gates', () => {
  it('says why a path was blocked when the runner reported an error', () => {
    const obs = clone(P1.observed);
    obs.new!.agent_tool = null;
    const r = evaluate(input(obs, { targetRevision: 'P1', pathErrors: { new: { agent_tool: 'Unauthenticated request to AI Gateway.' } } }));
    const blocked = r.checks.find((c) => c.id === 'new.agent_tool.evidence');
    expect(blocked?.explanation).toContain('Unauthenticated request to AI Gateway.');
  });

  it('fails faithfulness when the tool returns 3,199 but the assistant says 3,999', () => {
    const obs = clone(P1.observed);
    obs.new!.agent_reported_line_cents = 3999;
    const r = evaluate(input(obs, { targetRevision: 'P1' }));
    expect(r.status).toBe('fail');
    expect(r.reason).toBe('answer_misreports_quote');
  });

  it('sends a tax-inclusive quote to review instead of subtracting across tax', () => {
    const obs = clone(P1.observed);
    obs.new!.agent_tool!.tax_included = true;
    const r = evaluate(input(obs, { targetRevision: 'P1' }));
    expect(r.status).toBe('review');
    expect(r.coverage.review).toBe(1);
  });

  it('keeps a failing check visible when another cohort is blocked', () => {
    const obs = clone(B1.observed);
    obs.returning!.browser = null;
    const r = evaluate(input(obs));
    expect(r.status).toBe('fail');
    expect(r.control_status).toBe('blocked');
    expect(r.checks.some((c) => c.status === 'blocked')).toBe(true);
  });

  it('permits a browser-only promotion difference under the policy exception', () => {
    const browserOnly = { ...HOLIDAY_1, pathsOnly: ['browser' as const] };
    const r = evaluate(input(B1.observed, { policy: browserOnly }));
    expect(r.status).toBe('pass');
    expect(r.first_divergence).not.toBeNull();
    expect(r.permitted_difference).toBe(true);
  });
});

describe('catalog comparison (vercel/shop #552)', () => {
  it('reports missing and extra IDs when counts are equal', () => {
    const r = compareCatalog(['a', 'b', 'c'], ['a', 'b', 'd']);
    expect(r.status).toBe('fail');
    expect(r.missing_in_agent).toEqual(['c']);
    expect(r.extra_in_agent).toEqual(['d']);
  });

  it('separates ranking from membership', () => {
    const r = compareCatalog(['a', 'b', 'c'], ['c', 'b', 'a', 'a']);
    expect(r.status).toBe('pass');
    expect(r.order_matches).toBe(false);
    expect(compareCatalog(['a', 'b'], ['b', 'a'], { rankingInScope: true }).status).toBe('fail');
  });
});

describe('run.checked message', () => {
  it('reproduces the B1 fixture exactly', () => {
    const r = evaluate(input(B1.observed));
    const { checks, ...data } = toRunChecked(r, { snapshot: 'HOLIDAY-1', target_revision: 'B1' });
    expect(data).toEqual(B1);
    expect(checks!.length).toBeGreaterThan(0);
  });
});
