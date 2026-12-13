import type { Envelope, PreviewReadyData, RunCheckedData, RunRequestedData } from './contract/types';
import type { TaskBoard } from './board/types';
import { evaluate, toRunChecked, type EvaluateResult } from './verifier/evaluate';
import { intake } from './verifier/intake';
import type { AcceptResult, Ledger } from './verifier/ledger';
import { retest, type ShopperRunner } from './verifier/retest';
import { evaluateDiscovery, parseApprovedFacts, type DiscoverySpec } from './verifier/discovery';
import type { DiscoveryShopperResult } from './shoppers/discovery';
import { loadScenario, sameSnapshot, snapshotFrom, type CatalogSnapshot, type Scenario } from './verifier/scenarios';

// Person 2's service: reacts to run.requested and preview.ready, writes run.checked, issue.opened and retest.checked.

export interface VerifierDeps {
  ledger: Ledger;
  board: TaskBoard;
  runShoppers: ShopperRunner;
  /** Deliver an emitted event to teammates (HTTP webhooks). */
  publish: (e: Envelope) => Promise<void>;
  newRunId: () => string;
  now: () => string;
  channel: string;
  /** Permission refs this deployment may act on. Authorization happens before any reference is resolved. */
  allowedPermissions?: string[];
  /** Reads the store's catalog feed for a target ref (e.g. "sample:luma:B1"). */
  fetchCatalog: (target: string) => Promise<unknown>;
  /** Runs the discovery shopper (request + text-only catalog) against a target. */
  discover?: (target: string, spec: DiscoverySpec) => Promise<DiscoveryShopperResult>;
  /** Reads the merchant's approved-facts page for a target (HTML). */
  fetchApproved?: (target: string) => Promise<string>;
}

export interface HandleOutcome {
  result: AcceptResult['result'];
  reason?: string;
  emitted: Envelope[];
  errors: string[];
}

const sameOutcome = (a: EvaluateResult, b: EvaluateResult) =>
  a.status === b.status &&
  a.failed_checks.map((c) => c.id).join() === b.failed_checks.map((c) => c.id).join();

export function createVerifierService(deps: VerifierDeps) {
  const allowed = deps.allowedPermissions ?? ['sample:test-only'];
  /** Scenario frozen at run.requested, per case. Every retest uses it unchanged. */
  const frozen = new Map<string, { scenario: Scenario; snapshot: CatalogSnapshot; catalog: any }>();

  const emit = async (e: Envelope, out: HandleOutcome) => {
    const r = deps.ledger.accept(e);
    if (r.result !== 'accepted') out.errors.push(`ledger ${r.result} own ${e.kind}: ${r.reason ?? ''}`);
    out.emitted.push(e);
    try {
      await deps.publish(e);
    } catch (err) {
      out.errors.push(`publish ${e.kind} failed: ${err instanceof Error ? err.message : err}`);
    }
  };

  /** Discovery is its own question: it never changes the price verdict and never opens a repair task. */
  async function runDiscovery(target: string, spec: DiscoverySpec, catalog: any, out: HandleOutcome) {
    if (!deps.discover || !deps.fetchApproved) return evaluateDiscovery({ spec, report: null, toolText: [], catalog, approved: {} });
    let html = '';
    try {
      html = await deps.fetchApproved(target);
    } catch (e) {
      out.errors.push(`approved facts unavailable: ${e instanceof Error ? e.message : e}`);
    }
    const description = (catalog?.products ?? []).map((p: any) => p.description ?? '').join(' ');
    const approved = parseApprovedFacts(html, description);
    let shopper: DiscoveryShopperResult | null = null;
    try {
      shopper = await deps.discover(target, spec);
    } catch (e) {
      out.errors.push(`discovery failed: ${e instanceof Error ? e.message : e}`);
    }
    return { ...evaluateDiscovery({ spec, report: shopper?.report ?? null, toolText: shopper?.toolText ?? [], catalog, approved }), model: shopper?.model_id, answer: shopper?.final_text };
  }

  async function onRunRequested(env: Envelope<'run.requested', RunRequestedData>, out: HandleOutcome) {
    const d = env.data;
    const { scenario, snapshot } = frozen.get(env.case_id)!;
    // Two fresh sessions: one to observe, one to reproduce (PRD p.7 / p.9).
    const started_at = deps.now();
    let execution: RunCheckedData['execution'];
    const evalOnce = async () => {
      let run;
      try {
        run = await deps.runShoppers({ targetRevision: d.target_revision, target: `${d.store_ref}:${d.target_revision}`, cohorts: d.cohort, item: scenario.item });
        execution = run.execution ?? execution;
      } catch (e) {
        const why = e instanceof Error ? e.message : String(e);
        run = { observed: {}, observedRevision: {}, pathErrors: Object.fromEntries(d.cohort.map((c) => [c, { browser: why, agent_tool: why }])) };
      }
      return evaluate({ ...scenario, cohorts: d.cohort, targetRevision: d.target_revision, observed: run.observed, observedRevision: run.observedRevision, pathErrors: run.pathErrors });
    };
    const attempts = [await evalOnce(), await evalOnce()];
    const stable = sameOutcome(attempts[0], attempts[1]);

    // Close the comparison window: the catalog must not have changed while the shoppers ran (PRD p.6).
    let after: CatalogSnapshot | null = null;
    try {
      after = snapshotFrom((await deps.fetchCatalog(`${d.store_ref}:${d.target_revision}`)) as any, d.variant);
    } catch {}
    const comparable = sameSnapshot(snapshot, after);

    const data: RunCheckedData = toRunChecked(attempts[0], { snapshot: d.snapshot, target_revision: d.target_revision });
    data.execution = { ...execution, started_at, finished_at: deps.now(), attempts: attempts.length };
    data.catalog_snapshot = { ...snapshot, ...(comparable ? {} : { at_end: after }) };
    if (!comparable) Object.assign(data, { status: 'review', reason: 'incomparable_window' });
    if (d.discovery) {
      data.coverage.discovery = 'in_scope';
      data.discovery = await runDiscovery(`${d.store_ref}:${d.target_revision}`, d.discovery, frozen.get(env.case_id)!.catalog, out);
    }
    else if (!stable) Object.assign(data, { status: 'review', reason: 'unstable_results' });
    await emit({ version: '1.0', event_id: `${env.case_id}:${env.run_id}:run.checked`, case_id: env.case_id, run_id: env.run_id, kind: 'run.checked', owner: 2, at: deps.now(), data }, out);

    if (!stable || !comparable) return;
    const opened = await intake(deps.board, attempts, {
      case_id: env.case_id,
      run_id: env.run_id,
      ...scenario.intake,
      policyId: scenario.policy.id,
      market: d.market,
      variant: d.variant,
      revision: d.target_revision,
      channel: deps.channel,
      now: deps.now,
    });
    if (opened.action === 'delivery_failed') out.errors.push(`board: ${opened.error}`);
    const caseAlreadyOpened = deps.ledger.events(env.case_id).some((e) => e.kind === 'issue.opened');
    if (opened.event && !caseAlreadyOpened) await emit(opened.event, out);
  }

  async function onPreviewReady(env: Envelope<'preview.ready', PreviewReadyData>, out: HandleOutcome) {
    const req = deps.ledger.events(env.case_id).find((e) => e.kind === 'run.requested') as Envelope<'run.requested', RunRequestedData> | undefined;
    const base = frozen.get(env.case_id);
    if (!req || !base) return out.errors.push('no frozen scenario for case');
    const { scenario } = base;
    const r = await retest(
      { ...scenario, board: deps.board, runShoppers: deps.runShoppers, cohorts: req.data.cohort, scenario: req.data.scenario, newRunId: deps.newRunId, now: deps.now },
      env,
    );
    if (!r.delivery.ok) out.errors.push(`board: ${r.delivery.error}`);
    await emit(r.event, out);
  }

  return {
    async handle(env: Envelope): Promise<HandleOutcome> {
      const out: HandleOutcome = { result: 'accepted', emitted: [], errors: [] };
      if (env?.kind === 'run.requested') {
        const d = env.data as RunRequestedData;
        if (!allowed.includes(d?.permission_ref)) return { ...out, result: 'rejected', reason: 'permission_ref not authorized' };
        let catalog: unknown;
        try {
          catalog = await deps.fetchCatalog(`${d.store_ref}:${d.target_revision}`);
        } catch (e) {
          return { ...out, result: 'rejected', reason: `catalog unavailable: ${e instanceof Error ? e.message : e}` };
        }
        const loaded = loadScenario(d, catalog as any);
        if (!loaded) return { ...out, result: 'rejected', reason: 'unknown scenario, snapshot or variant' };
        const accepted = deps.ledger.accept(env);
        if (accepted.result !== 'accepted') return { ...out, result: accepted.result, reason: accepted.reason };
        frozen.set(env.case_id, { ...loaded, catalog });
        await onRunRequested(env as Envelope<'run.requested', RunRequestedData>, out);
        for (const e of accepted.released ?? []) if (e.kind === 'preview.ready') await onPreviewReady(e as Envelope<'preview.ready', PreviewReadyData>, out);
        return out;
      }
      const accepted = deps.ledger.accept(env);
      if (accepted.result !== 'accepted') return { ...out, result: accepted.result, reason: accepted.reason };

      for (const e of [env, ...(accepted.released ?? [])]) {
        if (e.kind === 'run.requested') await onRunRequested(e as Envelope<'run.requested', RunRequestedData>, out);
        if (e.kind === 'preview.ready') await onPreviewReady(e as Envelope<'preview.ready', PreviewReadyData>, out);
      }
      return out;
    },
  };
}
