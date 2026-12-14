// Shared message contract, PRD pages 5 and 14–17 (v1.0).
// Shared keys, types and units must match across all three owners. All money is integer minor units (cents).

export type Owner = 1 | 2 | 3;

export type Kind =
  | 'run.requested'
  | 'run.checked'
  | 'issue.opened'
  | 'repair.claimed'
  | 'preview.ready'
  | 'retest.checked'
  | 'decision.recorded'
  | 'repair.rejected'
  | 'repair.released';

export interface Envelope<K extends Kind = Kind, D = unknown> {
  version: string; // "1.0"
  event_id: string;
  case_id: string;
  run_id: string;
  kind: K;
  owner: Owner;
  at: string; // UTC ISO-8601
  data: D;
}

export type Cohort = 'new' | 'returning';
export type Path = 'browser' | 'agent_tool';
export type Status = 'pass' | 'fail' | 'blocked' | 'review';

/** One cart quote, as expected under policy or as observed on one path. */
export interface Quote {
  variant: string;
  quantity: number;
  currency: string;
  base_cents: number;
  discount_cents: number;
  line_cents: number;
  shipping_cents: number;
  tax_included: boolean;
  next_action: string;
}

export interface CohortObservation {
  browser: Quote | null; // null = path did not reach the quote stage
  agent_tool: Quote | null;
  agent_reported_line_cents: number | null; // what the assistant's final answer said
  evidence_refs: string[];
}

export interface Coverage {
  planned: number;
  completed: number;
  passed: number;
  blocked: number;
  review: number;
  discovery: 'out_of_scope' | 'in_scope';
}

export interface RunRequestedData {
  store_ref: string;
  scenario: string;
  variant: string;
  market: string;
  currency: string;
  quantity: number;
  cohort: Cohort[];
  target_revision: string;
  permission_ref: string;
  snapshot: string;
  /** Optional separate discovery test (PRD p.6): the shopper's request and what a right answer must satisfy. */
  discovery?: import('../verifier/discovery').DiscoverySpec;
}

export interface RunCheckedData {
  snapshot: string;
  target_revision: string;
  status: Status;
  expected: Partial<Record<Cohort, Quote>>;
  observed: Partial<Record<Cohort, CohortObservation>>;
  control_status: Status;
  reason: string;
  coverage: Coverage;
  /** Person 2 extension: one explanation per check (PRD p.8). Extra keys are allowed by the contract. */
  checks?: Check[];
  /** Person 2 extension: what actually ran, and when (PRD p.7 "provider-specific execution"). */
  execution?: Execution;
  /** Person 2 extension: catalog facts read from the store at the start of the window (and at the end, if they changed). */
  catalog_snapshot?: Record<string, unknown>;
  /** Person 2 extension: discovery verdict, reported beside (never instead of) the price verdict. */
  discovery?: import('../verifier/discovery').DiscoveryResult;
}

export interface IssueOpenedData {
  thread_ref: string;
  fingerprint: string;
  failed_check: string;
  evidence_refs: string[];
  expected_rule: string;
  allowed_scope: string;
}

export interface RepairClaimedData {
  thread_ref: string;
  attempt: string;
  operator: string;
  source_revision: string;
}

export interface PreviewReadyData {
  thread_ref: string;
  attempt: string;
  source_revision: string;
  preview_revision: string;
  isolated_target: string;
  changed_scope: string;
  artifact_ref: string;
  rollback_ref: string;
  parent_run_id: string;
}

export interface RetestCheckedData extends RunCheckedData {
  parent_run_id: string;
  thread_ref: string;
  attempt: string;
  preview_revision: string;
  scenario: string;
}

export interface DecisionRecordedData {
  reviewer: string;
  attempt: string;
  preview_revision: string;
  decision: string;
  production_changed: boolean;
}

export interface Execution {
  started_at?: string;
  finished_at?: string;
  attempts?: number;
  agent_model?: string;
  browser?: string;
  agent_tools?: string[];
}

export type Gate = 'evidence' | 'context' | 'identity' | 'rules' | 'action' | 'faithfulness';

/** One deterministic assertion result. */
export interface Check {
  id: string; // e.g. "new.agent_tool.discount_cents"
  cohort: Cohort;
  path: Path | 'pair';
  gate: Gate;
  status: Status;
  expected?: unknown;
  observed?: unknown;
  explanation: string;
}
