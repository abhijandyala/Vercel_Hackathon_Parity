import { describe, expect, it } from 'vitest';
import fixture from '../../fixtures/luma-01.events.json';
import type { Envelope } from '../contract/types';
import { Ledger } from './ledger';

const events = fixture as unknown as Envelope[];
const ev = (n: number) => structuredClone(events[n - 1]);
const replay = (l: Ledger, ns: number[]) => ns.map((n) => l.accept(ev(n)));

describe('ledger', () => {
  it('accepts the full LUMA-01 sample in order and ends on verified P1', () => {
    const l = new Ledger();
    expect(replay(l, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).map((r) => r.result)).toEqual(Array(10).fill('accepted'));
    expect(l.state('LUMA-01')).toMatchObject({ thread_ref: 'sample:board:01', current_preview: 'P1', current_verdict: 'pass', decision: 'approve_for_release_review' });
  });

  it('ignores a duplicate event_id: one task, one claim, one preview', () => {
    const l = new Ledger();
    replay(l, [1, 2, 3, 4, 5]);
    expect(replay(l, [3, 4, 5]).map((r) => r.result)).toEqual(['duplicate', 'duplicate', 'duplicate']);
    expect(l.events('LUMA-01')).toHaveLength(5);
  });

  it('rejects an unknown major version but accepts a minor bump', () => {
    const l = new Ledger();
    expect(l.accept({ ...ev(1), version: '2.0' }).result).toBe('rejected');
    expect(l.accept({ ...ev(1), version: '1.1' }).result).toBe('accepted');
  });

  it('rejects a message with missing identity', () => {
    const l = new Ledger();
    const bad = ev(1) as any;
    delete bad.case_id;
    expect(l.accept(bad).result).toBe('rejected');
  });

  it('rejects a message type written by the wrong owner', () => {
    const l = new Ledger();
    replay(l, [1]);
    expect(l.accept({ ...ev(2), owner: 3 }).result).toBe('rejected');
  });

  it('quarantines a preview until its claim exists, then releases it', () => {
    const l = new Ledger();
    replay(l, [1, 2, 3]);
    expect(l.accept(ev(5)).result).toBe('quarantined');
    const claim = l.accept(ev(4));
    expect(claim.result).toBe('accepted');
    expect(claim.released?.map((e) => e.event_id)).toEqual(['sample-event-05']);
    expect(l.state('LUMA-01').current_preview).toBe('P0');
  });

  it('keeps P1 current when the old P0 result arrives late, and requires a fresh P1 verdict', () => {
    const l = new Ledger();
    replay(l, [1, 2, 3, 4, 5, 7, 8]);
    expect(l.accept(ev(6)).result).toBe('accepted');
    expect(l.state('LUMA-01')).toMatchObject({ current_preview: 'P1', current_verdict: 'pending' });
  });

  it('does not let an older success replace a newer failure', () => {
    const l = new Ledger();
    replay(l, [1, 2, 3, 4, 5, 6, 7, 8]);
    const newerFail = { ...ev(9), event_id: 'p1-fail', run_id: 'R4', at: '2026-12-13T20:10:00Z', data: { ...ev(9).data as object, status: 'fail' } };
    l.accept(newerFail as Envelope);
    l.accept(ev(9)); // pass at 20:08, delivered late
    expect(l.state('LUMA-01').current_verdict).toBe('fail');
  });

  it('a later revision invalidates the earlier pass', () => {
    const l = new Ledger();
    replay(l, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    l.accept({ ...ev(7), event_id: 'claim-a3', at: '2026-12-13T20:11:00Z', data: { ...(ev(7).data as object), attempt: 'A3' } } as Envelope);
    l.accept({
      ...ev(8),
      event_id: 'preview-p2',
      at: '2026-12-13T20:12:00Z',
      data: { ...(ev(8).data as object), attempt: 'A3', preview_revision: 'P2', isolated_target: 'sample:preview:P2' },
    } as Envelope);
    expect(l.state('LUMA-01')).toMatchObject({ current_preview: 'P2', current_verdict: 'pending' });
  });

  it('rejects a second active claim on the same thread and source revision', () => {
    const l = new Ledger();
    replay(l, [1, 2, 3, 4]);
    const r = l.accept(ev(7)); // A2 claimed while A1 has no verdict yet
    expect(r.result).toBe('rejected');
    expect(r.reason).toMatch(/active claim/);
  });

  it('lets a new attempt claim after the earlier one was rejected before any preview', () => {
    const l = new Ledger();
    replay(l, [1, 2, 3, 4]);
    const rejected = { ...ev(4), event_id: 'rej-a1', kind: 'repair.rejected', at: '2026-12-13T20:03:30Z', data: { thread_ref: 'sample:board:01', attempt: 'A1', reason: 'scope_gate' } } as Envelope;
    expect(l.accept(rejected).result).toBe('accepted');
    expect(l.accept(ev(7)).result).toBe('accepted'); // A2 claims
  });

  it('lets a new attempt claim after the earlier one was released', () => {
    const l = new Ledger();
    replay(l, [1, 2, 3, 4]);
    l.accept({ ...ev(4), event_id: 'rel-a1', kind: 'repair.released', data: { thread_ref: 'sample:board:01', attempt: 'A1' } } as Envelope);
    expect(l.accept(ev(7)).result).toBe('accepted');
  });

  it('quarantines a rejection whose claim has not arrived, and refuses one from the wrong owner', () => {
    const l = new Ledger();
    replay(l, [1, 2, 3]);
    const rejected = { ...ev(4), event_id: 'rej-early', kind: 'repair.rejected', data: { thread_ref: 'sample:board:01', attempt: 'A1' } } as Envelope;
    expect(l.accept(rejected).result).toBe('quarantined');
    expect(l.accept({ ...rejected, event_id: 'rej-p2', owner: 2 }).result).toBe('rejected');
  });

  it('a rejection on another thread does not free this one', () => {
    const l = new Ledger();
    replay(l, [1, 2, 3, 4]);
    l.accept({ ...ev(3), event_id: 'issue-2', run_id: 'R1', data: { ...(ev(3).data as object), thread_ref: 'other-thread' } } as Envelope);
    l.accept({ ...ev(4), event_id: 'claim-other', data: { thread_ref: 'other-thread', attempt: 'A1', operator: 'x', source_revision: 'B1' } } as Envelope);
    l.accept({ ...ev(4), event_id: 'rej-other', kind: 'repair.rejected', data: { thread_ref: 'other-thread', attempt: 'A1' } } as Envelope);
    expect(l.accept(ev(7)).result).toBe('rejected'); // A1 on sample:board:01 is still active
  });

  it('rejects a decision for P0 and blocks one for P1 without P1 evidence', () => {
    const l = new Ledger();
    replay(l, [1, 2, 3, 4, 5, 6, 7, 8]);
    const forP0 = { ...ev(10), event_id: 'dec-p0', data: { ...(ev(10).data as object), attempt: 'A1', preview_revision: 'P0' } } as Envelope;
    expect(l.accept(forP0).result).toBe('rejected');
    expect(l.accept(ev(10)).result).toBe('quarantined');
    expect(l.accept(ev(9)).released?.map((e) => e.kind)).toEqual(['decision.recorded']);
  });
});
