import { describe, expect, it } from 'vitest';
import fixture from '../../fixtures/luma-01.events.json';
import type { Envelope, PreviewReadyData, RetestCheckedData, RunCheckedData } from '../contract/types';
import { MemoryBoard } from '../board/memory';
import { retest, type ShopperRunner } from './retest';
import { HOLIDAY_1 } from './policy';

const events = fixture as unknown as Envelope[];
const preview = (n: number) => events[n - 1] as Envelope<'preview.ready', PreviewReadyData>;
const observedOf = (n: number) => (events[n - 1].data as RunCheckedData).observed;

/** Fake runner that returns a fixture's observations for whatever target it is pointed at. */
const runnerReturning = (n: number, servedRevision?: string): ShopperRunner => async ({ targetRevision }) => ({
  observed: observedOf(n),
  observedRevision: { browser: servedRevision ?? targetRevision, agent_tool: servedRevision ?? targetRevision },
});

const deps = (runner: ShopperRunner, board = new MemoryBoard()) => ({
  board,
  runShoppers: runner,
  policy: HOLIDAY_1,
  item: { variant: 'LUMA-100', quantity: 1, currency: 'USD', base_cents: 3999 },
  primary: ['new' as const],
  cohorts: ['new' as const, 'returning' as const],
  scenario: 'holiday_offer',
  newRunId: () => 'R9',
  now: () => '2026-12-13T20:05:00Z',
});

const stripRunSpecific = ({ checks, ...d }: RetestCheckedData) => d;

describe('retest', () => {
  it('rejects the blanket-discount preview P0 and posts to the original thread', async () => {
    const board = new MemoryBoard();
    const out = await retest(deps(runnerReturning(6), board), preview(5));
    expect(out.event.kind).toBe('retest.checked');
    expect(out.event.run_id).toBe('R9');
    expect(stripRunSpecific(out.event.data)).toEqual(events[5].data);
    expect(board.replies).toHaveLength(1);
    expect(board.replies[0].threadId).toBe('sample:board:01');
    expect(board.replies[0].text).toMatch(/FAIL/);
    expect(board.replies[0].text).toMatch(/returning/);
  });

  it('passes the narrow preview P1 with fresh evidence', async () => {
    const out = await retest(deps(runnerReturning(9)), preview(8));
    expect(stripRunSpecific(out.event.data)).toEqual(events[8].data);
    expect(out.event.data.parent_run_id).toBe('R1');
  });

  it('is blocked, never a reused pass, when the served revision is not the preview', async () => {
    const out = await retest(deps(runnerReturning(9, 'P1-moved')), preview(8));
    expect(out.event.data.status).toBe('blocked');
    expect(out.event.data.reason).toBe('target_mismatch');
  });

  it('returns the verdict and reports failed delivery when Board is down', async () => {
    const out = await retest(deps(runnerReturning(9), new MemoryBoard({ down: true })), preview(8));
    expect(out.event.data.status).toBe('pass');
    expect(out.delivery).toMatchObject({ ok: false });
  });

  it('marks a runner crash as blocked with no observations', async () => {
    const crash: ShopperRunner = async () => {
      throw new Error('browser launch failed');
    };
    const out = await retest(deps(crash), preview(8));
    expect(out.event.data.status).toBe('blocked');
    expect(out.event.data.reason).toBe('path_unavailable');
  });
});
