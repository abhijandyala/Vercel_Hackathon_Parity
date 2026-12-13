/**
 * The shared message contract (PRD page 5 and pages 14-17).
 *
 * Copied from Person 1's `lib/contract/schemas.ts` + `parse.ts` (branch person-1)
 * with wire keys unchanged, plus:
 * - v1.1 optional fields on `repair.claimed` / `preview.ready` (Person 3) and the
 *   optional additions agreed with Persons 1 and 2 (`issue.opened`, `retest.checked`,
 *   `decision.recorded`);
 * - Person 3's new kinds (owner 3): repair.rejected, repair.escalated, repair.released,
 *   preview.retired, review.requested, decision.validated, connection.updated.
 *
 * Data objects are "loose": a newer minor version may add fields, and those pass
 * through untouched. Required fields are still required. Money is integer cents.
 */
import { z } from 'zod'

const cents = z.number().int()
const ref = z.string().min(1)
const utc = z.iso.datetime()

/** Pass, fail, blocked or review: Person 2's verdict words. */
export const checkStatus = z.enum(['pass', 'fail', 'blocked', 'review'])

export const quoteLine = z.looseObject({
  variant: z.string(),
  quantity: z.number().int(),
  currency: z.string(),
  base_cents: cents,
  discount_cents: cents,
  line_cents: cents,
  shipping_cents: cents,
  tax_included: z.boolean(),
  next_action: z.string(),
})

/** What one shopper cohort saw on each path. A path that never ran is absent. */
export const cohortObservation = z.looseObject({
  browser: quoteLine.optional(),
  agent_tool: quoteLine.optional(),
  agent_reported_line_cents: cents.optional(),
  evidence_refs: z.array(ref),
})

export const coverage = z.looseObject({
  planned: z.number().int(),
  completed: z.number().int(),
  passed: z.number().int(),
  blocked: z.number().int(),
  review: z.number().int(),
  discovery: z.string(),
})

const checkResult = {
  snapshot: z.string(),
  target_revision: z.string(),
  status: checkStatus,
  expected: z.record(z.string(), quoteLine),
  observed: z.record(z.string(), cohortObservation),
  control_status: checkStatus,
  reason: z.string(),
  coverage,
}

export const runRequestedData = z.looseObject({
  store_ref: ref,
  scenario: z.string(),
  variant: z.string(),
  market: z.string(),
  currency: z.string(),
  quantity: z.number().int().positive(),
  cohort: z.array(z.string()).min(1),
  target_revision: z.string(),
  permission_ref: ref,
  snapshot: z.string(),
})

export const runCheckedData = z.looseObject(checkResult)

export const issueOpenedData = z.looseObject({
  thread_ref: ref,
  fingerprint: z.string().min(1),
  failed_check: z.string(),
  evidence_refs: z.array(ref),
  expected_rule: z.string(),
  allowed_scope: z.string(),
  // optional additions (Person 3 handoff to Person 2, section 3)
  source_revision: z.string().min(1).optional(),
  store_ref: ref.optional(),
  allowed_scope_id: z.string().optional(),
})

export const gateViolation = z.looseObject({
  code: z.string(),
  path: z.string().optional(),
  line: z.string().optional(),
  message: z.string(),
})

/** Scope-gate verdict as carried on v1.1 repair events. */
export const scopeGateResult = z.looseObject({
  status: z.enum(['pass', 'reject', 'no_patch']),
  violations: z.array(gateViolation),
  files: z
    .array(
      z.looseObject({
        path: z.string(),
        status: z.string(),
        patch: z.string().optional(),
      }),
    )
    .optional(),
})

export const workerCheck = z.looseObject({
  name: z.string(),
  status: z.string(),
  detail: z.string().optional(),
})

/** Amounts the preflight read from one path of the preview. */
const preflightQuote = z.looseObject({
  line_cents: cents,
  discount_cents: cents,
  shipping_cents: cents,
  base_cents: cents,
})

/** Person 3's own pre-handoff check of the preview (a worker check, not Person 2's verdict). */
export const preflight = z.looseObject({
  at: utc.optional(),
  observed_revision: z.string().optional(),
  quotes: z
    .record(
      z.string(), // cohort: new | returning
      z.looseObject({ browser: preflightQuote.optional(), agent_tool: preflightQuote.optional() }),
    )
    .optional(),
  production_deployment_before: z.string().nullable().optional(),
  production_deployment_after: z.string().nullable().optional(),
})

export const repairOrigin = z.enum(['factory', 'seeded_by_team'])

/** v1.1 optional fields shared by repair.claimed and preview.ready. */
const repairV11 = {
  fingerprint: z.string().min(1).optional(),
  claim_ref: ref.optional(),
  parent_attempt: z.string().min(1).optional(),
  attempt_reason: z.string().optional(),
  /** "factory" for a real Factory run, "seeded_by_team" for the labeled P0 candidate. */
  origin: repairOrigin.optional(),
  deployment_id: z.string().optional(),
  targets: z
    .looseObject({
      browser: z.looseObject({ url: z.string() }).optional(),
      agent_tool: z.looseObject({ url: z.string(), method: z.string().optional() }).optional(),
    })
    .optional(),
  pr_url: z.string().optional(),
  diff_url: z.string().optional(),
  factory_session_ref: z.string().optional(),
  summary: z.looseObject({ customer_impact: z.string() }).optional(),
  unchanged_behavior: z.array(z.string()).optional(),
  remaining_risks: z.array(z.string()).optional(),
  worker_checks: z.array(workerCheck).optional(),
  expires_at: utc.optional(),
  scope_gate: scopeGateResult.optional(),
  preflight: preflight.optional(),
}

export const repairClaimedData = z.looseObject({
  thread_ref: ref,
  attempt: z.string().min(1),
  operator: ref,
  source_revision: z.string(),
  ...repairV11,
})

export const previewReadyData = z.looseObject({
  thread_ref: ref,
  attempt: z.string().min(1),
  source_revision: z.string(),
  preview_revision: z.string().min(1),
  isolated_target: ref,
  changed_scope: z.string(),
  artifact_ref: ref,
  rollback_ref: ref,
  parent_run_id: z.string().min(1),
  ...repairV11,
})

export const retestCheckedData = z.looseObject({
  ...checkResult,
  parent_run_id: z.string().min(1),
  thread_ref: ref,
  attempt: z.string().min(1),
  preview_revision: z.string().min(1),
  scenario: z.string(),
  // optional additions (Person 3 handoff to Person 2, section 6)
  fingerprint: z.string().optional(),
  observed_revision: z.string().optional(),
  blocked_reason: z.string().optional(),
})

/** PRD page 9: approve for release review, reject, or request changes. */
export const decisionValue = z.enum(['approve_for_release_review', 'reject', 'request_changes'])

export const decisionRecordedData = z.looseObject({
  reviewer: ref,
  attempt: z.string().min(1),
  preview_revision: z.string().min(1),
  decision: decisionValue,
  production_changed: z.boolean(),
  // optional additions (Person 3 handoff to Person 1)
  reason: z.string().optional(),
  thread_ref: ref.optional(),
  retest_run_id: z.string().optional(),
})

// ---- Person 3's new kinds (owner 3) ----

export const repairRejectedData = z.looseObject({
  thread_ref: ref,
  attempt: z.string().min(1),
  /** e.g. scope_gate, no_patch, LITERAL_AMOUNT. */
  reason: z.string().min(1),
  violations: z.array(gateViolation),
  message: z.string().optional(),
  artifact_ref: ref.optional(),
  pr_url: z.string().optional(),
})

export const repairEscalatedData = z.looseObject({
  thread_ref: ref,
  attempt: z.string().min(1),
  question: z.string().min(1),
  /** Who must answer, e.g. "merchant" or an owner number. */
  answer_owner: z.union([z.string().min(1), z.number().int()]),
  reason_code: z.string().optional(),
  evidence_refs: z.array(ref).optional(),
})

export const repairReleasedData = z.looseObject({
  thread_ref: ref,
  attempt: z.string().min(1),
  reason: z.string(),
})

export const previewRetiredData = z.looseObject({
  thread_ref: ref,
  attempt: z.string().min(1),
  preview_revision: z.string().min(1),
  reason: z.string(),
})

export const reviewRequestedData = z.looseObject({
  thread_ref: ref,
  attempt: z.string().min(1),
  preview_revision: z.string().min(1),
  retest_run_id: z.string().min(1),
  retest_event_id: z.string().min(1).optional(),
})

export const decisionValidatedData = z.looseObject({
  thread_ref: ref,
  attempt: z.string().min(1),
  preview_revision: z.string().min(1),
  outcome: z.enum(['accepted', 'rejected']),
  reason_code: z.string().optional(),
  decision: decisionValue.optional(),
  decision_event_id: z.string().min(1).optional(),
  production_changed: z.boolean().optional(),
})

export const connectionUpdatedData = z.looseObject({
  thread_ref: ref,
  connection: z.string().min(1),
  status: z.string().min(1),
  detail: z.string().optional(),
})

/** Which owner writes each kind (PRD page 5). One writer per kind. */
export const KIND_OWNER = {
  'run.requested': 1,
  'run.checked': 2,
  'issue.opened': 2,
  'repair.claimed': 3,
  'preview.ready': 3,
  'retest.checked': 2,
  'decision.recorded': 1,
  'repair.rejected': 3,
  'repair.escalated': 3,
  'repair.released': 3,
  'preview.retired': 3,
  'review.requested': 3,
  'decision.validated': 3,
  'connection.updated': 3,
} as const

export type Kind = keyof typeof KIND_OWNER
export const KINDS = Object.keys(KIND_OWNER) as Kind[]

export const DATA_SCHEMAS = {
  'run.requested': runRequestedData,
  'run.checked': runCheckedData,
  'issue.opened': issueOpenedData,
  'repair.claimed': repairClaimedData,
  'preview.ready': previewReadyData,
  'retest.checked': retestCheckedData,
  'decision.recorded': decisionRecordedData,
  'repair.rejected': repairRejectedData,
  'repair.escalated': repairEscalatedData,
  'repair.released': repairReleasedData,
  'preview.retired': previewRetiredData,
  'review.requested': reviewRequestedData,
  'decision.validated': decisionValidatedData,
  'connection.updated': connectionUpdatedData,
} as const

/**
 * The identity every message carries (PRD page 5). `at` is checked separately so a
 * non-UTC time gets its own reason (`bad_time`).
 */
export const envelope = z.object({
  version: z.string().regex(/^\d+\.\d+$/),
  event_id: z.string().min(1),
  case_id: z.string().min(1),
  run_id: z.string().min(1),
  kind: z.string(),
  owner: z.number().int(),
  at: z.string(),
  data: z.record(z.string(), z.unknown()),
})

type Envelope<K extends Kind, D> = {
  version: string
  event_id: string
  case_id: string
  run_id: string
  kind: K
  owner: (typeof KIND_OWNER)[K]
  at: string
  data: D
}

export type QuoteLine = z.infer<typeof quoteLine>
export type CohortObservation = z.infer<typeof cohortObservation>
export type CheckStatus = z.infer<typeof checkStatus>
export type Decision = z.infer<typeof decisionValue>
export type ScopeGateResult = z.infer<typeof scopeGateResult>

type DataOf = { [K in Kind]: z.infer<(typeof DATA_SCHEMAS)[K]> }

export type RunRequested = Envelope<'run.requested', DataOf['run.requested']>
export type RunChecked = Envelope<'run.checked', DataOf['run.checked']>
export type IssueOpened = Envelope<'issue.opened', DataOf['issue.opened']>
export type RepairClaimed = Envelope<'repair.claimed', DataOf['repair.claimed']>
export type PreviewReady = Envelope<'preview.ready', DataOf['preview.ready']>
export type RetestChecked = Envelope<'retest.checked', DataOf['retest.checked']>
export type DecisionRecorded = Envelope<'decision.recorded', DataOf['decision.recorded']>
export type RepairRejected = Envelope<'repair.rejected', DataOf['repair.rejected']>
export type RepairEscalated = Envelope<'repair.escalated', DataOf['repair.escalated']>
export type RepairReleased = Envelope<'repair.released', DataOf['repair.released']>
export type PreviewRetired = Envelope<'preview.retired', DataOf['preview.retired']>
export type ReviewRequested = Envelope<'review.requested', DataOf['review.requested']>
export type DecisionValidated = Envelope<'decision.validated', DataOf['decision.validated']>
export type ConnectionUpdated = Envelope<'connection.updated', DataOf['connection.updated']>

export type ParityEvent = { [K in Kind]: Envelope<K, DataOf[K]> }[Kind]

export type EventOf<K extends Kind> = Extract<ParityEvent, { kind: K }>

// ---- parsing ----

/** The contract major version this service understands. Any 1.x is accepted. */
export const SUPPORTED_MAJOR = 1
/** Version stamped on events Person 3 emits. */
export const EMIT_VERSION = '1.1'

export type RejectReason =
  | 'not_an_object'
  | 'missing_identity'
  | 'unknown_major'
  | 'bad_time'
  | 'unknown_kind'
  | 'wrong_owner'
  | 'invalid_data'

export type ParseResult =
  | { ok: true; event: ParityEvent }
  | { ok: false; reason: RejectReason; event_id?: string; detail?: string }

const IDENTITY = ['version', 'event_id', 'case_id', 'run_id', 'kind', 'owner', 'at', 'data'] as const

const isKind = (kind: string): kind is Kind => Object.hasOwn(KIND_OWNER, kind)

/**
 * Validates one incoming message (PRD page 5): reject missing identity, an unknown
 * major version, a non-UTC time, an unknown kind, a kind written by the wrong owner,
 * or data that breaks the shared shape. Never throws.
 */
export function parseEvent(raw: unknown): ParseResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, reason: 'not_an_object' }
  }
  const record = raw as Record<string, unknown>
  const eventId = typeof record.event_id === 'string' ? record.event_id : undefined
  const fail = (reason: RejectReason, detail?: string): ParseResult => ({
    ok: false,
    reason,
    event_id: eventId,
    detail,
  })

  const missing = IDENTITY.filter((key) => record[key] === undefined || record[key] === null || record[key] === '')
  if (missing.length > 0) {
    return fail('missing_identity', missing.join(', '))
  }

  const head = envelope.safeParse(raw)
  if (!head.success) {
    return fail('missing_identity', head.error.issues.map((i) => i.path.join('.')).join(', '))
  }

  const major = Number(head.data.version.split('.')[0])
  if (major !== SUPPORTED_MAJOR) {
    return fail('unknown_major', head.data.version)
  }

  if (!utc.safeParse(head.data.at).success) {
    return fail('bad_time', head.data.at)
  }

  const kind = head.data.kind
  if (!isKind(kind)) {
    return fail('unknown_kind', kind)
  }
  if (head.data.owner !== KIND_OWNER[kind]) {
    return fail('wrong_owner', `${kind} is written by owner ${KIND_OWNER[kind]}`)
  }

  const data = DATA_SCHEMAS[kind].safeParse(head.data.data)
  if (!data.success) {
    return fail('invalid_data', data.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '))
  }

  return { ok: true, event: { ...head.data, kind, data: data.data } as ParityEvent }
}
