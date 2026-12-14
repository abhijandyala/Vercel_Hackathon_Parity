import { describe, expect, it } from 'vitest';
import fixture from '../../fixtures/luma-01.events.json';
import type { Envelope } from '../contract/types';
import { measure } from './measure';

const events = fixture as unknown as Envelope[];

describe('measurement summary (PRD p.11)', () => {
  it('counts paired tasks across checks and retests, with the denominator', () => {
    const m = measure(events);
    // run.checked B1 (1 pass, 1 fail) + retest P0 (1 pass, 1 fail) + retest P1 (2 pass)
    expect(m.paired_tasks).toEqual({ planned: 6, passed: 4, failed: 2, blocked: 0, review: 0 });
    expect(m.pass_rate).toBe('4/6 paired tasks passed');
  });

  it('counts independently verified repairs separately from rejected candidates', () => {
    const m = measure(events);
    expect(m.verified_repairs).toEqual([{ case_id: 'LUMA-01', preview_revision: 'P1', attempt: 'A2', approved_for_release_review: true }]);
    expect(m.rejected_candidates).toEqual([{ case_id: 'LUMA-01', preview_revision: 'P0', attempt: 'A1', reason: 'overbroad_promotion' }]);
  });

  it('never reports test runs as revenue', () => {
    expect(measure(events).incremental_revenue).toBe('unmeasured: test events never count as sales');
  });

  it('does not count a pass that a newer failure on the same preview replaced', () => {
    const p1 = events[8];
    const newerFail = { ...p1, event_id: 'x', at: '2026-12-13T20:30:00Z', data: { ...(p1.data as object), status: 'fail', reason: 'missing_promotion' } };
    expect(measure([...events, newerFail as Envelope]).verified_repairs).toEqual([]);
  });
});
