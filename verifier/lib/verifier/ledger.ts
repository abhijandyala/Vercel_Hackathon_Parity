import type { Envelope, Kind, Owner, Status } from '../contract/types';

// Event ledger enforcing the team agreement (PRD p.5):
// duplicates have no effect, unknown majors and missing identity are rejected,
// out-of-order messages wait in quarantine for their parent, an older success never
// replaces a newer failure, and a new revision needs a fresh check.

export type AcceptResult =
  | { result: 'accepted'; released?: Envelope[]; reason?: undefined }
  | { result: 'duplicate' | 'quarantined' | 'rejected'; reason?: string; released?: undefined };

export interface CaseState {
  thread_ref: string | null;
  current_preview: string | null;
  /** Verdict for the current preview: 'pending' until a retest of that exact revision arrives. */
  current_verdict: Status | 'pending' | null;
  decision: string | null;
}

const WRITER: Record<Kind, Owner> = {
  'run.requested': 1,
  'run.checked': 2,
  'issue.opened': 2,
  'repair.claimed': 3,
  'preview.ready': 3,
  'retest.checked': 2,
  'decision.recorded': 1,
  // Person 3 closes a claim that will never get a preview (scope gate rejected it, or it was released).
  'repair.rejected': 3,
  'repair.released': 3,
};
const SUPPORTED_MAJOR = '1';

type D = Record<string, any>;
type ParentCheck = { ok: true } | { ok: false; missing: true } | { ok: false; missing: false; reason: string };
const OK: ParentCheck = { ok: true };
const MISSING: ParentCheck = { ok: false, missing: true };
const reject = (reason: string): ParentCheck => ({ ok: false, missing: false, reason });

const latest = <T extends Envelope>(xs: T[]) => xs.reduce<T | undefined>((a, b) => (!a || b.at > a.at ? b : a), undefined);

export class Ledger {
  private byCase = new Map<string, Envelope[]>();
  private seen = new Set<string>();
  private quarantine: Envelope[] = [];

  events(caseId: string): Envelope[] {
    return [...(this.byCase.get(caseId) ?? [])];
  }

  accept(env: Envelope): AcceptResult {
    const invalid = this.validate(env);
    if (invalid) return { result: 'rejected', reason: invalid };
    if (this.seen.has(env.event_id) || this.quarantine.some((q) => q.event_id === env.event_id)) {
      return { result: 'duplicate' };
    }
    const parent = this.parentCheck(env);
    if (!parent.ok) {
      if (parent.missing) {
        this.quarantine.push(env);
        return { result: 'quarantined', reason: 'parent not yet received' };
      }
      return { result: 'rejected', reason: parent.reason };
    }
    this.store(env);
    return { result: 'accepted', released: this.drain() };
  }

  state(caseId: string): CaseState {
    const evs = this.events(caseId);
    const of = (k: Kind) => evs.filter((e) => e.kind === k);
    const preview = latest(of('preview.ready'));
    const previewRev = (preview?.data as D | undefined)?.preview_revision ?? null;
    const verdict = latest(of('retest.checked').filter((e) => (e.data as D).preview_revision === previewRev));
    const decision = latest(of('decision.recorded').filter((e) => (e.data as D).preview_revision === previewRev));
    return {
      thread_ref: (of('issue.opened')[0]?.data as D | undefined)?.thread_ref ?? null,
      current_preview: previewRev,
      current_verdict: previewRev ? ((verdict?.data as D | undefined)?.status ?? 'pending') : null,
      decision: (decision?.data as D | undefined)?.decision ?? null,
    };
  }

  private validate(env: Envelope): string | null {
    for (const k of ['version', 'event_id', 'case_id', 'run_id', 'kind', 'owner', 'at', 'data'] as const) {
      if (env?.[k] === undefined || env[k] === null || env[k] === '') return `missing ${k}`;
    }
    if (String(env.version).split('.')[0] !== SUPPORTED_MAJOR) return `unsupported major version ${env.version}`;
    if (!(env.kind in WRITER)) return `unknown kind ${env.kind}`;
    if (WRITER[env.kind] !== env.owner) return `${env.kind} is written by owner ${WRITER[env.kind]}, not ${env.owner}`;
    if (Number.isNaN(Date.parse(env.at))) return 'invalid at';
    return null;
  }

  private parentCheck(env: Envelope): ParentCheck {
    const evs = this.events(env.case_id);
    const d = env.data as D;
    const find = (k: Kind, pred: (x: D, e: Envelope) => boolean) => evs.filter((e) => e.kind === k && pred(e.data as D, e));

    switch (env.kind) {
      case 'run.requested':
        return OK;
      case 'run.checked':
        return find('run.requested', (_, e) => e.run_id === env.run_id).length ? OK : MISSING;
      case 'issue.opened':
        return find('run.checked', (_, e) => e.run_id === env.run_id).length ? OK : MISSING;
      case 'repair.claimed': {
        if (!find('issue.opened', (x) => x.thread_ref === d.thread_ref).length) return MISSING;
        const active = find(
          'repair.claimed',
          (x) => x.thread_ref === d.thread_ref && x.source_revision === d.source_revision && x.attempt !== d.attempt,
        )
          .filter((c) => !find('retest.checked', (x) => x.attempt === (c.data as D).attempt).length)
          .filter((c) => !evs.some((e) => (e.kind === 'repair.rejected' || e.kind === 'repair.released') && (e.data as D).thread_ref === d.thread_ref && (e.data as D).attempt === (c.data as D).attempt));
        if (!active.length) return OK;
        const attempt = (active[0].data as D).attempt;
        // A preview handed off and awaiting its verdict: the verdict may simply not have arrived yet.
        if (find('preview.ready', (x) => x.attempt === attempt).length) return MISSING;
        return reject(`active claim ${attempt} already holds this thread and revision`);
      }
      case 'repair.rejected':
      case 'repair.released':
        return find('repair.claimed', (x) => x.thread_ref === d.thread_ref && x.attempt === d.attempt).length ? OK : MISSING;
      case 'preview.ready':
        return find('repair.claimed', (x) => x.thread_ref === d.thread_ref && x.attempt === d.attempt).length ? OK : MISSING;
      case 'retest.checked':
        return find('preview.ready', (x) => x.preview_revision === d.preview_revision && x.attempt === d.attempt).length ? OK : MISSING;
      case 'decision.recorded': {
        const verdict = latest(find('retest.checked', (x) => x.preview_revision === d.preview_revision && x.attempt === d.attempt));
        if (!verdict) return MISSING;
        const status = (verdict.data as D).status;
        return status === 'pass' ? OK : reject(`${d.preview_revision} was not verified (latest retest: ${status})`);
      }
    }
  }

  private store(env: Envelope) {
    this.seen.add(env.event_id);
    const list = this.byCase.get(env.case_id) ?? [];
    list.push(env);
    this.byCase.set(env.case_id, list);
  }

  /** Release quarantined messages whose parent has now arrived, repeatedly. */
  private drain(): Envelope[] {
    const released: Envelope[] = [];
    let progress = true;
    while (progress) {
      progress = false;
      for (const q of [...this.quarantine]) {
        const p = this.parentCheck(q);
        if (p.ok || !p.missing) {
          this.quarantine = this.quarantine.filter((x) => x !== q);
          if (p.ok) {
            this.store(q);
            released.push(q);
          }
          progress = true;
        }
      }
    }
    return released;
  }
}
