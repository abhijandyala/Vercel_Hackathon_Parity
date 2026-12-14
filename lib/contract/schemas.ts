/**
 * The shared message contract (PRD page 5 and pages 14-17).
 *
 * These schemas MIRROR the team agreement; they do not define it. Wire keys are
 * kept exactly as written. Changing a shared key needs Person 2 and Person 3 to
 * agree first. Money is always integer cents.
 *
 * Data objects are "loose": a newer minor version may add fields, and those
 * pass through untouched. Required fields are still required.
 */
import { z } from 'zod'

const cents = z.number().int()
const ref = z.string().min(1)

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
})

export const repairClaimedData = z.looseObject({
  thread_ref: ref,
  attempt: z.string().min(1),
  operator: ref,
  source_revision: z.string(),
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
})

export const retestCheckedData = z.looseObject({
  ...checkResult,
  parent_run_id: z.string().min(1),
  thread_ref: ref,
  attempt: z.string().min(1),
  preview_revision: z.string().min(1),
  scenario: z.string(),
})

/** PRD page 9: approve for release review, reject, or request changes. */
export const decisionValue = z.enum(['approve_for_release_review', 'reject', 'request_changes'])

export const decisionRecordedData = z.looseObject({
  reviewer: ref,
  attempt: z.string().min(1),
  preview_revision: z.string().min(1),
  decision: decisionValue,
  production_changed: z.boolean(),
  // Person 3 asks for these too (integration guide, section 3); optional so older messages parse.
  thread_ref: ref.optional(),
  retest_run_id: z.string().min(1).optional(),
  reason: z.string().min(1).optional(),
})

/** Person 3: the passing retest is ready for the merchant's decision. */
export const reviewRequestedData = z.looseObject({
  thread_ref: ref,
  attempt: z.string().min(1),
  preview_revision: z.string().min(1),
  retest_run_id: z.string().min(1),
})

/** Person 3: whether the merchant's decision was accepted. */
export const decisionValidatedData = z.looseObject({
  thread_ref: ref,
  attempt: z.string().min(1),
  preview_revision: z.string().min(1),
  outcome: z.enum(['accepted', 'rejected']),
  reason_code: z.string().optional(),
  decision: decisionValue.optional(),
})

/** Person 3's bookkeeping messages: accepted so they are not reported as errors, not shown. */
const repairNote = z.looseObject({})

/** Which owner writes each kind (PRD page 5). One writer per kind. */
export const KIND_OWNER = {
  'run.requested': 1,
  'run.checked': 2,
  'issue.opened': 2,
  'repair.claimed': 3,
  'preview.ready': 3,
  'retest.checked': 2,
  'decision.recorded': 1,
  'review.requested': 3,
  'decision.validated': 3,
  'repair.rejected': 3,
  'repair.escalated': 3,
  'repair.released': 3,
  'preview.retired': 3,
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
  'review.requested': reviewRequestedData,
  'decision.validated': decisionValidatedData,
  'repair.rejected': repairNote,
  'repair.escalated': repairNote,
  'repair.released': repairNote,
  'preview.retired': repairNote,
  'connection.updated': repairNote,
} as const

/** The identity every message carries (PRD page 5). `at` is UTC. */
export const envelope = z.object({
  version: z.string().regex(/^\d+\.\d+$/),
  event_id: z.string().min(1),
  case_id: z.string().min(1),
  run_id: z.string().min(1),
  kind: z.string(),
  owner: z.number().int(),
  at: z.iso.datetime(),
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

export type RunRequested = Envelope<'run.requested', z.infer<typeof runRequestedData>>
export type RunChecked = Envelope<'run.checked', z.infer<typeof runCheckedData>>
export type IssueOpened = Envelope<'issue.opened', z.infer<typeof issueOpenedData>>
export type RepairClaimed = Envelope<'repair.claimed', z.infer<typeof repairClaimedData>>
export type PreviewReady = Envelope<'preview.ready', z.infer<typeof previewReadyData>>
export type RetestChecked = Envelope<'retest.checked', z.infer<typeof retestCheckedData>>
export type DecisionRecorded = Envelope<'decision.recorded', z.infer<typeof decisionRecordedData>>
export type ReviewRequested = Envelope<'review.requested', z.infer<typeof reviewRequestedData>>
export type DecisionValidated = Envelope<
  'decision.validated',
  z.infer<typeof decisionValidatedData>
>
type RepairNoteKind =
  | 'repair.rejected'
  | 'repair.escalated'
  | 'repair.released'
  | 'preview.retired'
  | 'connection.updated'
export type RepairNote = {
  [K in RepairNoteKind]: Envelope<K, Record<string, unknown>>
}[RepairNoteKind]

export type ParityEvent =
  | RunRequested
  | RunChecked
  | IssueOpened
  | RepairClaimed
  | PreviewReady
  | RetestChecked
  | DecisionRecorded
  | ReviewRequested
  | DecisionValidated
  | RepairNote

export type EventOf<K extends Kind> = Extract<ParityEvent, { kind: K }>
