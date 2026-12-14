import { describe, expect, it } from 'vitest';
import fixture from '../fixtures/luma-01.events.json';
import type { Envelope, RunCheckedData } from './contract/types';
import { MemoryBoard } from './board/memory';
import { Ledger } from './verifier/ledger';
import { createVerifierService } from './service';
import type { ShopperRunner } from './verifier/retest';

const events = fixture as unknown as Envelope[];
const ev = (n: number) => structuredClone(events[n - 1]);
const OBS: Record<string, number> = { B1: 2, P0: 6, P1: 9 }; // fixture holding each revision's observations

const fixtureRunner = (sequence?: string[]): ShopperRunner => {
  let i = 0;
  return async ({ targetRevision }) => {
    const rev = sequence ? sequence[i++] : targetRevision;
    return { observed: (ev(OBS[rev]).data as RunCheckedData).observed, observedRevision: { browser: targetRevision, agent_tool: targetRevision } };
  };
};

const catalog = (price = 3999, inStock = true, revision = 'B1') => ({
  store_ref: 'sample:luma', revision, currency: 'USD',
  products: [{ id: 'LUMA-MOISTURIZER', description: 'A rich everyday cream for dry skin.', variants: [{ id: 'LUMA-50', size_ml: 50, list_price_cents: 2499, in_stock: true }, { id: 'LUMA-100', size_ml: 100, list_price_cents: price, in_stock: inStock }] }],
});

const setup = (runner = fixtureRunner(), catalogs: Array<ReturnType<typeof catalog>> = [catalog()]) => {
  let c = 0;
  const published: Envelope[] = [];
  const board = new MemoryBoard();
  const ledger = new Ledger();
  let n = 0;
  const svc = createVerifierService({
    ledger,
    board,
    runShoppers: runner,
    publish: async (e) => {
      published.push(e);
    },
    newRunId: () => `R${++n + 100}`,
    now: () => '2026-12-13T20:01:00Z',
    channel: 'parity',
    fetchCatalog: async () => catalogs[Math.min(c++, catalogs.length - 1)],
    discover: async () => ({
      report: { selected: 'LUMA-100', candidates: ['LUMA-50', 'LUMA-100'], attributes: { fragrance_free: { value: 'unknown', evidence: null }, dry_skin: { value: 'yes', evidence: 'for dry skin' } } },
      toolText: ['{"description":"A rich everyday cream for dry skin."}'],
      final_text: '',
      model_id: 'test-model',
    }),
    fetchApproved: async () => '<p>Approved catalog: <strong>fragrance-free is true</strong>.</p>',
  });
  return { svc, published, board, ledger };
};

describe('verifier service', () => {
  it('run.requested → two fresh attempts → run.checked (fail) and one issue.opened', async () => {
    const { svc, published, board } = setup();
    const out = await svc.handle(ev(1));
    expect(out.result).toBe('accepted');
    expect(published.map((e) => e.kind)).toEqual(['run.checked', 'issue.opened']);
    const checked = published[0] as Envelope<'run.checked', RunCheckedData>;
    expect(checked.run_id).toBe('R1');
    expect(checked.data).toMatchObject({ status: 'fail', reason: 'missing_promotion', target_revision: 'B1', snapshot: 'HOLIDAY-1' });
    expect(board.tasks).toHaveLength(1);
    expect(published[1].data).toMatchObject({ thread_ref: board.tasks[0].id, fingerprint: 'luma|offer|LUMA-100|holiday|US|new|agent_quote' });
  });

  it('takes the list price from the store catalog, not from code', async () => {
    const { svc, published } = setup(fixtureRunner(), [catalog(4999)]);
    await svc.handle(ev(1));
    expect((published[0].data as any).expected.new).toMatchObject({ base_cents: 4999, discount_cents: 1000, line_cents: 3999 });
    expect((published[0].data as any).catalog_snapshot).toMatchObject({ revision: 'B1', variant: 'LUMA-100', list_price_cents: 4999, in_stock: true });
  });

  it('marks the run incomparable when the catalog changes during the window, and opens no task', async () => {
    const { svc, published, board } = setup(fixtureRunner(), [catalog(3999), catalog(2999)]);
    await svc.handle(ev(1));
    expect(published.map((e) => e.kind)).toEqual(['run.checked']);
    expect(published[0].data).toMatchObject({ status: 'review', reason: 'incomparable_window' });
    expect(board.tasks).toHaveLength(0);
  });

  it('rejects a run for a variant the catalog does not have', async () => {
    const { svc } = setup();
    const e = ev(1);
    (e.data as any).variant = 'LUMA-999';
    expect((await svc.handle(e)).result).toBe('rejected');
  });

  it('retests previews against the frozen baseline snapshot, not the preview catalog', async () => {
    const { svc, published, board } = setup(fixtureRunner(), [catalog(3999), catalog(3999), catalog(1999, true, 'P1')]);
    await svc.handle(ev(1));
    const t = board.tasks[0].id;
    for (const n of [4, 5]) {
      const e = ev(n);
      (e.data as any).thread_ref = t;
      await svc.handle(e);
    }
    const retest = published.find((e) => e.kind === 'retest.checked')!;
    expect((retest.data as any).expected.new.base_cents).toBe(3999);
  });

  it('runs discovery separately when requested and reports it beside the price verdict', async () => {
    const { svc, published, board } = setup();
    const e = ev(1);
    (e.data as any).discovery = { request: 'Find the 100 ml fragrance-free moisturizer for dry skin under $40.', size_ml: 100, max_price_cents: 4000, attributes: ['fragrance_free', 'dry_skin'] };
    await svc.handle(e);
    const d = published[0].data as any;
    expect(d.status).toBe('fail'); // the price verdict is unchanged
    expect(d.coverage.discovery).toBe('in_scope');
    expect(d.discovery).toMatchObject({ status: 'review', reason: 'attribute_unknown_on_text_path', selected: { variant: 'LUMA-100' } });
    expect(d.discovery.attributes.find((a: any) => a.name === 'fragrance_free')).toMatchObject({ claimed: 'unknown', approved: true, outcome: 'unknown' });
    expect(board.tasks).toHaveLength(1); // discovery opens no repair task
  });

  it('leaves discovery out of scope when not requested', async () => {
    const { svc, published } = setup();
    await svc.handle(ev(1));
    expect((published[0].data as any).coverage.discovery).toBe('out_of_scope');
    expect((published[0].data as any).discovery).toBeUndefined();
  });

  it('records when the run happened and what executed it', async () => {
    const { svc, published } = setup();
    await svc.handle(ev(1));
    expect((published[0].data as any).execution).toMatchObject({ started_at: '2026-12-13T20:01:00Z', finished_at: '2026-12-13T20:01:00Z', attempts: 2 });
  });

  it('sends issue.opened with the existing thread when a new case reproduces a known bug', async () => {
    const { svc, published, board } = setup();
    await svc.handle(ev(1));
    const second = ev(1);
    Object.assign(second, { event_id: 'case2-req', case_id: 'LUMA-02', run_id: 'R7' });
    await svc.handle(second);
    const issues = published.filter((e) => e.kind === 'issue.opened');
    expect(board.tasks).toHaveLength(1);
    expect(issues.map((e) => [e.case_id, (e.data as any).thread_ref])).toEqual([
      ['LUMA-01', board.tasks[0].id],
      ['LUMA-02', board.tasks[0].id],
    ]);
  });

  it('does not resend issue.opened when the same case runs again', async () => {
    const { svc, published } = setup();
    await svc.handle(ev(1));
    const rerun = ev(1);
    Object.assign(rerun, { event_id: 'rerun-req', run_id: 'R1-again' });
    await svc.handle(rerun);
    expect(published.filter((e) => e.kind === 'issue.opened')).toHaveLength(1);
  });

  it('marks inconsistent attempts as review and opens no task', async () => {
    const { svc, published, board } = setup(fixtureRunner(['B1', 'P1']));
    await svc.handle(ev(1));
    expect(published.map((e) => e.kind)).toEqual(['run.checked']);
    expect(published[0].data).toMatchObject({ status: 'review', reason: 'unstable_results' });
    expect(board.tasks).toHaveLength(0);
  });

  it('preview.ready → retest.checked on the original thread; P0 rejected, P1 accepted', async () => {
    const { svc, published, board } = setup();
    await svc.handle(ev(1));
    const thread = board.tasks[0].id;
    const withThread = (n: number) => {
      const e = ev(n);
      (e.data as any).thread_ref = thread;
      return e;
    };
    await svc.handle(withThread(4));
    await svc.handle(withThread(5));
    await svc.handle(withThread(7));
    await svc.handle(withThread(8));
    const retests = published.filter((e) => e.kind === 'retest.checked');
    expect(retests.map((e) => [(e.data as any).preview_revision, (e.data as any).status])).toEqual([
      ['P0', 'fail'],
      ['P1', 'pass'],
    ]);
    expect(board.replies.filter((r) => r.threadId === thread)).toHaveLength(2);
  });

  it('ignores a duplicate run.requested: no second run', async () => {
    const { svc, published } = setup();
    await svc.handle(ev(1));
    expect((await svc.handle(ev(1))).result).toBe('duplicate');
    expect(published.filter((e) => e.kind === 'run.checked')).toHaveLength(1);
  });

  it('rejects a run.requested for a store it has no permission for', async () => {
    const { svc, published } = setup();
    const e = ev(1);
    (e.data as any).permission_ref = 'none';
    const out = await svc.handle(e);
    expect(out.result).toBe('rejected');
    expect(published).toHaveLength(0);
  });
});
