import type { Cohort, CohortObservation, Envelope, Path, PreviewReadyData, RetestCheckedData } from '../contract/types';
import type { TaskBoard } from '../board/types';
import { evaluate, toRunChecked, type EvaluateResult } from './evaluate';
import type { Item, OfferPolicy } from './policy';

// Independent retest (PRD p.10): a preview is a candidate. Rerun the original task and the control
// in fresh sessions against the exact preview revision, then post the verdict to the original thread.

export interface ShopperRunRequest {
  targetRevision: string;
  /** Opaque reference to the isolated deployment to shop, e.g. a preview URL ref. */
  target: string;
  cohorts: Cohort[];
  item: Item;
}

export interface ShopperRunResult {
  observed: Partial<Record<Cohort, CohortObservation>>;
  /** Revision each path's target reported serving. */
  observedRevision: Partial<Record<Path, string>>;
  /** What executed the run. */
  execution?: import('../contract/types').Execution;
  /** Why a path produced no quote. */
  pathErrors?: Partial<Record<Cohort, Partial<Record<Path, string>>>>;
}

/** Runs Path A (browser) and Path B (agent) in separate fresh sessions. */
export type ShopperRunner = (req: ShopperRunRequest) => Promise<ShopperRunResult>;

export interface RetestDeps {
  board: TaskBoard;
  runShoppers: ShopperRunner;
  policy: OfferPolicy;
  item: Item;
  cohorts: Cohort[];
  primary: Cohort[];
  scenario: string;
  newRunId: () => string;
  now: () => string;
}

export interface RetestOutcome {
  event: Envelope<'retest.checked', RetestCheckedData>;
  result: EvaluateResult;
  delivery: { ok: true; reply_id: string } | { ok: false; error: string };
}

export function summarize(r: EvaluateResult, label: string): string {
  const lines = [`${label}: ${r.status.toUpperCase()} (${r.reason}), control ${r.control_status}`];
  for (const [cohort, obs] of Object.entries(r.observed)) {
    const exp = r.expected[cohort as Cohort];
    lines.push(
      `- ${cohort}: expected ${exp?.line_cents} + ${exp?.shipping_cents} shipping · browser ${obs?.browser?.line_cents ?? 'blocked'} · agent tool ${obs?.agent_tool?.line_cents ?? 'blocked'}`,
    );
  }
  for (const c of r.checks.filter((c) => c.status !== 'pass')) lines.push(`  ✗ ${c.id} [${c.status}] ${c.explanation}`);
  if (r.first_divergence) {
    const d = r.first_divergence;
    lines.push(`First divergent field: ${d.cohort}.${d.field} (browser ${d.browser}, agent ${d.agent_tool})`);
  }
  lines.push(`Coverage: ${r.coverage.passed}/${r.coverage.planned} cohorts passed, ${r.coverage.blocked} blocked, ${r.coverage.review} review`);
  return lines.join('\n');
}

export async function retest(deps: RetestDeps, preview: Envelope<'preview.ready', PreviewReadyData>): Promise<RetestOutcome> {
  const p = preview.data;
  const run_id = deps.newRunId();

  let run: ShopperRunResult;
  try {
    run = await deps.runShoppers({ targetRevision: p.preview_revision, target: p.isolated_target, cohorts: deps.cohorts, item: deps.item });
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    run = { observed: {}, observedRevision: {}, pathErrors: Object.fromEntries(deps.cohorts.map((c) => [c, { browser: why, agent_tool: why }])) };
  }

  const result = evaluate({
    policy: deps.policy,
    item: deps.item,
    cohorts: deps.cohorts,
    primary: deps.primary,
    targetRevision: p.preview_revision,
    observed: run.observed,
    observedRevision: run.observedRevision,
    pathErrors: run.pathErrors,
  });

  const event: Envelope<'retest.checked', RetestCheckedData> = {
    version: '1.0',
    event_id: `${preview.case_id}:${run_id}:retest.checked`,
    case_id: preview.case_id,
    run_id,
    kind: 'retest.checked',
    owner: 2,
    at: deps.now(),
    data: {
      parent_run_id: p.parent_run_id,
      thread_ref: p.thread_ref,
      attempt: p.attempt,
      preview_revision: p.preview_revision,
      scenario: deps.scenario,
      ...toRunChecked(result, { snapshot: deps.policy.id, target_revision: p.preview_revision }),
    },
  };

  const text = `${summarize(result, `Independent retest ${run_id} of ${p.preview_revision} (attempt ${p.attempt}, artifact ${p.artifact_ref})`)}\nVerdict from fresh sessions; the repair worker's own report is not used.`;
  let delivery: RetestOutcome['delivery'];
  try {
    const reply = await deps.board.reply(p.thread_ref, text, event.event_id);
    delivery = { ok: true, reply_id: reply.id };
  } catch (e) {
    delivery = { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
  return { event, result, delivery };
}
