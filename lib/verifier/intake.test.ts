import { describe, expect, it } from 'vitest';
import events from '../../fixtures/luma-01.events.json';
import type { RunCheckedData } from '../contract/types';
import { MemoryBoard } from '../board/memory';
import { evaluate, type EvaluateInput } from './evaluate';
import { fingerprintFor, intake, type IntakeContext } from './intake';
import { HOLIDAY_1 } from './policy';

const B1 = events[1].data as unknown as RunCheckedData;
const P1 = events[8].data as unknown as RunCheckedData;
const item = { variant: 'LUMA-100', quantity: 1, currency: 'USD', base_cents: 3999 };
const run = (observed: EvaluateInput['observed'], targetRevision = 'B1') =>
  evaluate({ policy: HOLIDAY_1, item, cohorts: ['new', 'returning'], primary: ['new'], targetRevision, observed });

const ctx: IntakeContext = {
  case_id: 'LUMA-01',
  run_id: 'R1',
  merchant: 'luma',
  scenarioKind: 'offer',
  ruleKey: 'holiday',
  policyId: 'HOLIDAY-1',
  market: 'US',
  variant: 'LUMA-100',
  variantLabel: '100 ml',
  revision: 'B1',
  channel: 'parity',
  now: () => '2026-12-13T20:02:00Z',
};

describe('fingerprint', () => {
  it('matches the PRD sample fingerprint for the B1 agent discount failure', () => {
    const r = run(B1.observed);
    expect(fingerprintFor(r.failed_checks[0], ctx)).toBe('luma|offer|LUMA-100|holiday|US|new|agent_quote');
  });
});

describe('intake', () => {
  it('files an equal-and-wrong failure as a both-paths defect', async () => {
    const obs = structuredClone(B1.observed);
    obs.new!.browser = { ...obs.new!.agent_tool! };
    const board = new MemoryBoard();
    const out = await intake(board, [run(obs), run(obs)], ctx);
    expect(out.action).toBe('created');
    expect(out.finding?.fingerprint).toBe('luma|offer|LUMA-100|holiday|US|new|pair');
    expect(out.finding?.title).toBe('Eligible 100 ml holiday quote misses $8 discount on both paths');
    expect(out.finding?.allowed_scope).toBe('Isolated storefront cart and agent quote promotion calculation only');
  });

  it('does not open a task from a single unreproduced attempt', async () => {
    const board = new MemoryBoard();
    const out = await intake(board, [run(B1.observed)], ctx);
    expect(out.action).toBe('needs_reproduction');
    expect(board.tasks).toHaveLength(0);
  });

  it('opens one task with the PRD fields when the failure reproduces', async () => {
    const board = new MemoryBoard();
    const out = await intake(board, [run(B1.observed), run(B1.observed)], ctx);
    expect(out.action).toBe('created');
    expect(board.tasks).toHaveLength(1);
    const task = board.tasks[0];
    expect(task.text).toContain('Eligible 100 ml holiday quote misses $8 discount on agent path');
    expect(task.text).toContain('Allowed change');
    expect(task.labels.fingerprint).toBe('luma|offer|LUMA-100|holiday|US|new|agent_quote');
    expect(out.event).toMatchObject({
      kind: 'issue.opened',
      owner: 2,
      case_id: 'LUMA-01',
      run_id: 'R1',
      data: {
        thread_ref: task.id,
        fingerprint: 'luma|offer|LUMA-100|holiday|US|new|agent_quote',
        failed_check: 'new.agent_tool.discount_cents',
        expected_rule: 'HOLIDAY-1',
        allowed_scope: 'Isolated agent quote promotion calculation only',
      },
    });
  });

  it('updates the same task when the failure repeats', async () => {
    const board = new MemoryBoard();
    await intake(board, [run(B1.observed), run(B1.observed)], ctx);
    const again = await intake(board, [run(B1.observed), run(B1.observed)], { ...ctx, run_id: 'R1b' });
    expect(again.action).toBe('updated');
    expect(again.event).toMatchObject({ kind: 'issue.opened', run_id: 'R1b', data: { thread_ref: board.tasks[0].id, fingerprint: 'luma|offer|LUMA-100|holiday|US|new|agent_quote' } });
    expect(board.tasks).toHaveLength(1);
    expect(board.replies.filter((r) => r.threadId === board.tasks[0].id)).toHaveLength(1);
  });

  it('stores an investigation, not a repair task, when attempts conflict', async () => {
    const board = new MemoryBoard();
    const out = await intake(board, [run(B1.observed), run(P1.observed)], ctx);
    expect(out.action).toBe('investigation');
    expect(board.tasks).toHaveLength(0);
  });

  it('routes a misreported-but-correct tool quote to review, not repair', async () => {
    const obs = structuredClone(P1.observed);
    obs.new!.agent_reported_line_cents = 3999;
    const board = new MemoryBoard();
    const out = await intake(board, [run(obs, 'P1'), run(obs, 'P1')], ctx);
    expect(out.action).toBe('review');
    expect(board.tasks).toHaveLength(0);
  });

  it('opens nothing for a pass, a block or a review', async () => {
    const board = new MemoryBoard();
    expect((await intake(board, [run(P1.observed, 'P1'), run(P1.observed, 'P1')], ctx)).action).toBe('none');
    expect(board.tasks).toHaveLength(0);
  });

  it('after a create timeout, finds the task that did land instead of making a second', async () => {
    const board = new MemoryBoard({ failCreateAfterWrite: 1 });
    const out = await intake(board, [run(B1.observed), run(B1.observed)], ctx);
    expect(out.action).toBe('created');
    expect(board.tasks).toHaveLength(1);
    expect(out.event!.data.thread_ref).toBe(board.tasks[0].id);
  });

  it('persists the finding and reports failed delivery when Board is down', async () => {
    const board = new MemoryBoard({ down: true });
    const out = await intake(board, [run(B1.observed), run(B1.observed)], ctx);
    expect(out.action).toBe('delivery_failed');
    expect(out.finding?.fingerprint).toBe('luma|offer|LUMA-100|holiday|US|new|agent_quote');
    expect(out.error).toMatch(/unavailable/);
  });
});
