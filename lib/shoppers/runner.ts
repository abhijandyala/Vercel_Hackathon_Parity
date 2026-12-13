import type { LanguageModel } from 'ai';
import type { Browser } from 'playwright';
import type { Cohort, CohortObservation, Path } from '../contract/types';
import type { ShopperRunRequest, ShopperRunResult } from '../verifier/retest';
import { runAgentShopper, type AgentShopperInput, type AgentShopperResult } from './agent';
import { runBrowserShopper, type BrowserShopperInput, type BrowserShopperResult } from './browser';

// Runs both paths for every cohort in separate fresh sessions, in parallel.
// Retry rule (PRD p.7): a transient failure is retried once in a new session; both attempts are logged.

export interface RunnerDeps {
  browser: () => Promise<Browser>;
  model: () => LanguageModel;
  /** Opaque target ref (e.g. "sample:preview:P1") → base URL. Authorize before resolving. */
  resolveTarget: (target: string) => string;
  saveEvidence?: BrowserShopperInput['saveEvidence'];
  /** Injection point for tests. */
  paths?: {
    browser?: (i: BrowserShopperInput) => Promise<BrowserShopperResult>;
    agent?: (i: AgentShopperInput) => Promise<AgentShopperResult>;
  };
}

export interface PathAttempt {
  cohort: Cohort;
  path: Path;
  attempt: 1 | 2;
  ok: boolean;
  revision: string | null;
  error?: string;
  detail: BrowserShopperResult | AgentShopperResult;
}

export type RunnerResult = ShopperRunResult & { attempts: PathAttempt[] };

async function withRetry<T extends { quote: unknown; revision: string | null; error?: string }>(
  cohort: Cohort,
  path: Path,
  attempts: PathAttempt[],
  run: () => Promise<T>,
): Promise<T> {
  let last!: T;
  for (const n of [1, 2] as const) {
    try {
      last = await run();
    } catch (e) {
      last = { quote: null, revision: null, error: e instanceof Error ? e.message : String(e) } as T;
    }
    attempts.push({ cohort, path, attempt: n, ok: last.quote !== null, revision: last.revision, error: last.error, detail: last as any });
    if (last.quote !== null) break;
  }
  return last;
}

export function createShopperRunner(deps: RunnerDeps) {
  const shopBrowser = deps.paths?.browser ?? runBrowserShopper;
  const shopAgent = deps.paths?.agent ?? runAgentShopper;

  return async (req: ShopperRunRequest): Promise<RunnerResult> => {
    const storeUrl = deps.resolveTarget(req.target);
    const browser = await deps.browser();
    const attempts: PathAttempt[] = [];

    const perCohort = await Promise.all(
      req.cohorts.map(async (cohort) => {
        const [b, a] = await Promise.all([
          withRetry(cohort, 'browser', attempts, () =>
            shopBrowser({
              browser, storeUrl, cohort, item: req.item,
              saveEvidence: deps.saveEvidence && ((step, png) => deps.saveEvidence!(`${req.target}:${cohort}:${step}`, png)),
            }),
          ),
          withRetry(cohort, 'agent_tool', attempts, () => shopAgent({ model: deps.model(), storeUrl, cohort, item: req.item })),
        ]);
        const obs: CohortObservation = {
          browser: b.quote,
          agent_tool: a.quote,
          agent_reported_line_cents: (a as AgentShopperResult).reported_line_cents ?? null,
          evidence_refs: [
            `${req.target}:${cohort}:browser`,
            `${req.target}:${cohort}:agent`,
            ...((b as BrowserShopperResult).steps ?? []).flatMap((s) => (s.evidence_ref ? [s.evidence_ref] : [])),
          ],
        };
        const clean = (s?: string) => s?.replace(/\x1b\[[0-9;]*m/g, '').split('\n')[0];
        const errs = { ...(b.quote ? {} : { browser: clean(b.error) ?? 'no quote' }), ...(a.quote ? {} : { agent_tool: clean(a.error) ?? 'agent did not call the quote tool' }) };
        return [cohort, obs, b.revision, a.revision, errs] as const;
      }),
    );

    // Report the first revision that differs from the target, so a moved target is never scored as the target.
    const served = (i: 2 | 3) => perCohort.map((c) => c[i]).find((r) => r && r !== req.targetRevision) ?? perCohort.map((c) => c[i]).find(Boolean);
    const observedRevision: Partial<Record<Path, string>> = {};
    const br = served(2);
    const ar = served(3);
    if (br) observedRevision.browser = br;
    if (ar) observedRevision.agent_tool = ar;

    return {
      observed: Object.fromEntries(perCohort.map(([c, o]) => [c, o])),
      observedRevision,
      execution: {
        browser: 'chromium',
        agent_model: attempts.map((a) => (a.detail as AgentShopperResult).model_id).find(Boolean),
        agent_tools: ['quote_cart'],
      },
      pathErrors: Object.fromEntries(perCohort.map(([c, , , , errs]) => [c, errs])),
      attempts,
    };
  };
}
