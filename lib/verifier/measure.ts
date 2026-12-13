import type { Envelope, RetestCheckedData, RunCheckedData } from '../contract/types';

// What Parity can measure today (PRD p.11): paired-task outcomes and independently verified repairs.
// Sales impact needs authorized order data and a credible comparison; test events never count as sales.

export interface Measurement {
  paired_tasks: { planned: number; passed: number; failed: number; blocked: number; review: number };
  pass_rate: string;
  verified_repairs: Array<{ case_id: string; preview_revision: string; attempt: string; approved_for_release_review: boolean }>;
  rejected_candidates: Array<{ case_id: string; preview_revision: string; attempt: string; reason: string }>;
  incremental_revenue: 'unmeasured: test events never count as sales';
}

export function measure(events: Envelope[]): Measurement {
  const tally = { planned: 0, passed: 0, failed: 0, blocked: 0, review: 0 };
  for (const e of events) {
    if (e.kind !== 'run.checked' && e.kind !== 'retest.checked') continue;
    const c = (e.data as RunCheckedData).coverage;
    tally.planned += c.planned;
    tally.passed += c.passed;
    tally.blocked += c.blocked;
    tally.review += c.review;
    tally.failed += c.planned - c.passed - c.blocked - c.review;
  }

  // Latest verdict per (case, preview): an older pass never outlives a newer failure.
  const latest = new Map<string, Envelope<'retest.checked', RetestCheckedData>>();
  for (const e of events) {
    if (e.kind !== 'retest.checked') continue;
    const d = e.data as RetestCheckedData;
    const key = `${e.case_id}|${d.preview_revision}`;
    const prev = latest.get(key);
    if (!prev || e.at > prev.at) latest.set(key, e as Envelope<'retest.checked', RetestCheckedData>);
  }
  const approved = (caseId: string, rev: string) =>
    events.some((e) => e.kind === 'decision.recorded' && e.case_id === caseId && (e.data as any).preview_revision === rev && (e.data as any).decision === 'approve_for_release_review');

  const verdicts = [...latest.values()].sort((a, b) => a.at.localeCompare(b.at));
  return {
    paired_tasks: tally,
    pass_rate: `${tally.passed}/${tally.planned} paired tasks passed`,
    verified_repairs: verdicts
      .filter((e) => e.data.status === 'pass')
      .map((e) => ({ case_id: e.case_id, preview_revision: e.data.preview_revision, attempt: e.data.attempt, approved_for_release_review: approved(e.case_id, e.data.preview_revision) })),
    rejected_candidates: verdicts
      .filter((e) => e.data.status === 'fail')
      .map((e) => ({ case_id: e.case_id, preview_revision: e.data.preview_revision, attempt: e.data.attempt, reason: e.data.reason })),
    incremental_revenue: 'unmeasured: test events never count as sales',
  };
}
