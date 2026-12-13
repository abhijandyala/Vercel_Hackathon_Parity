import type { Check, Cohort, CohortObservation, Coverage, Path, Quote, RunCheckedData, Status } from '../contract/types';
import { expectedQuote, type Item, type OfferPolicy } from './policy';

// Deterministic verdicts (PRD p.8). Gates run in order per cohort and path:
// evidence → context → identity → rules → action, plus faithfulness for the agent's final answer.
// Model explanations never feed into this.

export interface EvaluateInput {
  policy: OfferPolicy;
  item: Item;
  cohorts: Cohort[];
  /** Cohorts the offer is meant for. Every other cohort is a control. */
  primary: Cohort[];
  targetRevision: string;
  observed: Partial<Record<Cohort, CohortObservation>>;
  /** Revision each path actually reported serving. Omitted = assumed to be the target. */
  observedRevision?: Partial<Record<Path, string>>;
  /** Why a path produced no quote, as reported by the runner. */
  pathErrors?: Partial<Record<Cohort, Partial<Record<Path, string>>>>;
}

export interface Divergence {
  cohort: Cohort;
  field: keyof Quote;
  browser: unknown;
  agent_tool: unknown;
}

export interface EvaluateResult {
  status: Status;
  control_status: Status;
  reason: string;
  coverage: Coverage;
  checks: Check[];
  failed_checks: Check[];
  first_divergence: Divergence | null;
  /** True when the paths differ but the policy explicitly allows it. */
  permitted_difference: boolean;
  expected: Partial<Record<Cohort, Quote>>;
  observed: Partial<Record<Cohort, CohortObservation>>;
}

const PATHS: Path[] = ['browser', 'agent_tool'];
const RULE_FIELDS = ['base_cents', 'discount_cents', 'line_cents', 'shipping_cents'] as const;
const DIVERGENCE_FIELDS: Array<keyof Quote> = [
  'variant',
  'quantity',
  'currency',
  'base_cents',
  'discount_cents',
  'line_cents',
  'shipping_cents',
  'next_action',
];

/** Worst status wins: a passing price never erases a failed check. */
export function combine(statuses: Status[]): Status {
  for (const s of ['fail', 'blocked', 'review'] as const) if (statuses.includes(s)) return s;
  return 'pass';
}

function expectedFor(policy: OfferPolicy, item: Item, cohort: Cohort, path: Path): Quote {
  if (policy.pathsOnly && !policy.pathsOnly.includes(path)) {
    return expectedQuote({ ...policy, discountCohorts: [] }, item, cohort);
  }
  return expectedQuote(policy, item, cohort);
}

function checkPath(input: EvaluateInput, cohort: Cohort, path: Path, quote: Quote | null, reported: number | null): Check[] {
  const checks: Check[] = [];
  const id = (s: string) => `${cohort}.${path}.${s}`;
  const add = (c: Omit<Check, 'cohort' | 'path'>) => checks.push({ cohort, path, ...c });

  // 1 · Evidence
  if (!quote) {
    const why = input.pathErrors?.[cohort]?.[path];
    add({ id: id('evidence'), gate: 'evidence', status: 'blocked', explanation: `${path} did not reach the cart quote${why ? `: ${why}` : ''}` });
    return checks;
  }

  // 2 · Context
  const servedRevision = input.observedRevision?.[path] ?? input.targetRevision;
  if (servedRevision !== input.targetRevision) {
    add({
      id: id('revision'),
      gate: 'context',
      status: 'blocked',
      expected: input.targetRevision,
      observed: servedRevision,
      explanation: `${path} served ${servedRevision}, not the target ${input.targetRevision}`,
    });
    return checks;
  }
  if (quote.currency !== input.policy.currency || quote.tax_included) {
    add({
      id: id('context'),
      gate: 'context',
      status: 'review',
      observed: { currency: quote.currency, tax_included: quote.tax_included },
      explanation: 'Quote is not comparable (currency or tax basis differs). Repeat the run instead of subtracting.',
    });
    return checks;
  }

  // 3 · Identity
  const exp = expectedFor(input.policy, input.item, cohort, path);
  for (const field of ['variant', 'quantity'] as const) {
    if (quote[field] !== exp[field]) {
      add({
        id: id(field),
        gate: 'identity',
        status: 'fail',
        expected: exp[field],
        observed: quote[field],
        explanation: `${path} selected ${field} ${quote[field]}, expected ${exp[field]}. Price comparison suppressed.`,
      });
      return checks;
    }
  }
  add({ id: id('identity'), gate: 'identity', status: 'pass', explanation: `${exp.variant} × ${exp.quantity}` });

  // 4 · Rules
  for (const field of RULE_FIELDS) {
    const ok = quote[field] === exp[field];
    add({
      id: id(field),
      gate: 'rules',
      status: ok ? 'pass' : 'fail',
      expected: exp[field],
      observed: quote[field],
      explanation: ok
        ? `${field} matches ${input.policy.id}`
        : `${field} is ${quote[field]}, ${input.policy.id} requires ${exp[field]} (off by ${quote[field] - exp[field]})`,
    });
  }

  // 5 · Action
  const actionOk = quote.next_action === exp.next_action;
  add({
    id: id('next_action'),
    gate: 'action',
    status: actionOk ? 'pass' : 'fail',
    expected: exp.next_action,
    observed: quote.next_action,
    explanation: actionOk ? 'Required next step is available' : `Offered ${quote.next_action}, shopper must ${exp.next_action}`,
  });

  // Faithfulness: did the assistant report what its tool returned?
  if (path === 'agent_tool' && reported !== null) {
    const ok = reported === quote.line_cents;
    add({
      id: id('reported_line_cents'),
      gate: 'faithfulness',
      status: ok ? 'pass' : 'fail',
      expected: quote.line_cents,
      observed: reported,
      explanation: ok
        ? 'Assistant reported the tool quote faithfully'
        : `Tool returned ${quote.line_cents} but the assistant said ${reported}. Investigate answer generation, not storefront pricing.`,
    });
  }
  return checks;
}

function reasonFor(c: Check): string {
  if (c.gate === 'evidence') return 'path_unavailable';
  if (c.gate === 'context') return c.status === 'blocked' ? 'target_mismatch' : 'context_mismatch';
  if (c.gate === 'identity') return c.id.endsWith('.variant') ? 'wrong_variant' : 'wrong_quantity';
  if (c.gate === 'action') return 'impossible_next_action';
  if (c.gate === 'faithfulness') return 'answer_misreports_quote';
  const field = c.id.split('.').pop();
  if (field === 'discount_cents' || field === 'line_cents') {
    return (c.observed as number) < (c.expected as number) ? 'missing_promotion' : 'overbroad_promotion';
  }
  if (field === 'shipping_cents') return 'shipping_mismatch';
  return 'base_price_mismatch';
}

function firstDivergence(cohorts: Cohort[], observed: EvaluateInput['observed']): Divergence | null {
  for (const cohort of cohorts) {
    const b = observed[cohort]?.browser;
    const a = observed[cohort]?.agent_tool;
    if (!b || !a) continue;
    for (const field of DIVERGENCE_FIELDS) {
      if (b[field] !== a[field]) return { cohort, field, browser: b[field], agent_tool: a[field] };
    }
  }
  return null;
}

export function evaluate(input: EvaluateInput): EvaluateResult {
  const checks: Check[] = [];
  const cohortStatus: Partial<Record<Cohort, Status>> = {};
  let completed = 0;

  for (const cohort of input.cohorts) {
    const obs = input.observed[cohort];
    const cohortChecks = PATHS.flatMap((path) =>
      checkPath(input, cohort, path, obs?.[path] ?? null, path === 'agent_tool' ? (obs?.agent_reported_line_cents ?? null) : null),
    );
    if (obs?.browser && obs?.agent_tool) completed++;
    cohortStatus[cohort] = combine(cohortChecks.map((c) => c.status));
    checks.push(...cohortChecks);
  }

  const statuses = input.cohorts.map((c) => cohortStatus[c]!);
  const status = combine(statuses);
  const controls = input.cohorts.filter((c) => !input.primary.includes(c));
  const control_status = combine(controls.map((c) => cohortStatus[c]!));
  const decisive = checks.find((c) => c.status === status);
  const first_divergence = firstDivergence(input.cohorts, input.observed);

  return {
    status,
    control_status,
    reason: status === 'pass' ? 'verified_for_tested_scope' : reasonFor(decisive!),
    coverage: {
      planned: input.cohorts.length,
      completed,
      passed: statuses.filter((s) => s === 'pass').length,
      blocked: statuses.filter((s) => s === 'blocked').length,
      review: statuses.filter((s) => s === 'review').length,
      discovery: 'out_of_scope',
    },
    checks,
    failed_checks: checks.filter((c) => c.status === 'fail'),
    first_divergence,
    permitted_difference: status === 'pass' && first_divergence !== null,
    expected: Object.fromEntries(input.cohorts.map((c) => [c, expectedQuote(input.policy, input.item, c)])),
    observed: input.observed,
  };
}

export function toRunChecked(r: EvaluateResult, ctx: { snapshot: string; target_revision: string }): RunCheckedData {
  return {
    snapshot: ctx.snapshot,
    target_revision: ctx.target_revision,
    status: r.status,
    expected: r.expected,
    observed: r.observed,
    control_status: r.control_status,
    reason: r.reason,
    coverage: r.coverage,
    checks: r.checks,
  };
}

export interface CatalogComparison {
  status: Status;
  missing_in_agent: string[];
  extra_in_agent: string[];
  order_matches: boolean;
  counts: { browser: number; agent_tool: number };
}

/** Compare ordered, deduplicated product IDs. Membership first, ranking only when in scope. */
export function compareCatalog(browser: string[], agent: string[], opts: { rankingInScope?: boolean } = {}): CatalogComparison {
  const b = [...new Set(browser)];
  const a = [...new Set(agent)];
  const missing_in_agent = b.filter((id) => !a.includes(id));
  const extra_in_agent = a.filter((id) => !b.includes(id));
  const order_matches = b.length === a.length && b.every((id, i) => a[i] === id);
  const membershipFails = missing_in_agent.length > 0 || extra_in_agent.length > 0;
  return {
    status: membershipFails || (opts.rankingInScope && !order_matches) ? 'fail' : 'pass',
    missing_in_agent,
    extra_in_agent,
    order_matches,
    counts: { browser: b.length, agent_tool: a.length },
  };
}
