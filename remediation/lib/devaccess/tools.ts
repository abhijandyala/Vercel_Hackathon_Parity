/**
 * Optional developer access (PRD 03 page 10): the operations a CLI in a deployment
 * workflow or an approved assistant over MCP may perform on a Parity case.
 *
 * Read-only over the event log: `getCase` and `listEvidence` fold the stored events
 * through the same reducer as the website and serve them redacted the same way
 * GET /api/cases/:caseId/events does. `requestRepairProposal` never starts work: a
 * proposal only happens through the approved Board task, an independent retest and the
 * merchant's decision, so it answers with those gates and the case's place in them.
 *
 * Every call checks, in order: a bearer token (`PARITY_DEVACCESS_TOKEN`, compared in
 * constant time; unset means deny everything), a per-token rate limit, the tenant
 * (only the public `sample` tenant) and the case id format.
 */
import { createHash, timingSafeEqual } from 'node:crypto'
import type { ParityEvent } from '@/lib/domain/contract'
import { reduce } from '@/lib/domain/reducer'
import { caseStatus, currentAttempt, initialState, type AttemptState, type CaseState } from '@/lib/domain/state'
import { ARTIFACT_TENANT } from '@/lib/store/artifacts'
import { redact } from '@/lib/store/redact'

export const DEVACCESS_TENANT = ARTIFACT_TENANT // 'sample'
export const TOKEN_ENV = 'PARITY_DEVACCESS_TOKEN'

/** LUMA-01 style: an upper-case store code, a dash, a 2-4 digit number. */
export const CASE_ID = /^[A-Z][A-Z0-9]{1,15}-\d{2,4}$/

export const RATE_LIMIT = { max: 60, windowMs: 60_000 }
export const MAX_EVIDENCE = 200

export type DenyCode = 'not_authorized' | 'rate_limited' | 'unknown_tenant' | 'invalid_case_id' | 'case_not_found'

export type ToolResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: DenyCode; message: string; retry_after_s?: number }

export type RateLimiter = { take(key: string, nowMs: number): { allowed: boolean; retryAfterMs: number } }

/** Fixed window per key, in this process's memory (each serverless instance counts on its own). */
export function memoryRateLimiter(max = RATE_LIMIT.max, windowMs = RATE_LIMIT.windowMs): RateLimiter {
  const windows = new Map<string, { start: number; count: number }>()
  return {
    take(key, nowMs) {
      const w = windows.get(key)
      if (!w || nowMs - w.start >= windowMs) {
        windows.set(key, { start: nowMs, count: 1 })
        return { allowed: true, retryAfterMs: 0 }
      }
      if (w.count >= max) return { allowed: false, retryAfterMs: w.start + windowMs - nowMs }
      w.count += 1
      return { allowed: true, retryAfterMs: 0 }
    },
  }
}

export type DevAccessDeps = {
  /** The configured token; undefined or empty denies every call. */
  configuredToken: string | undefined
  listEvents: (caseId: string) => Promise<ParityEvent[]>
  limiter: RateLimiter
  now: () => number
}

let liveLimiter: RateLimiter | undefined

/** Live dependencies: the env token, the Blob-backed event store, one limiter per process. */
export async function liveDeps(): Promise<DevAccessDeps> {
  const { eventStore } = await import('@/lib/store/events')
  liveLimiter ??= memoryRateLimiter()
  return {
    configuredToken: process.env[TOKEN_ENV],
    listEvents: (caseId) => eventStore().list(caseId),
    limiter: liveLimiter,
    now: Date.now,
  }
}

const digest = (s: string) => createHash('sha256').update(s, 'utf8').digest()

/** Constant-time token check over fixed-length digests. False when nothing is configured. */
export function tokenMatches(configured: string | undefined, given: string | undefined | null): boolean {
  if (!configured || !given) return false
  return timingSafeEqual(digest(configured), digest(given))
}

export type Access = { token?: string | null; tenant?: string; case_id: string }

const deny = (error: DenyCode, message: string, retry_after_s?: number): ToolResult<never> =>
  retry_after_s === undefined ? { ok: false, error, message } : { ok: false, error, message, retry_after_s }

/** Auth → rate limit → tenant → case id. Auth goes first so nothing is learned without a token. */
function gate(deps: DevAccessDeps, access: Access): ToolResult<never> | null {
  if (!tokenMatches(deps.configuredToken, access.token)) {
    return deny('not_authorized', 'A valid Parity developer access token for this merchant is required.')
  }
  const key = digest(access.token!).toString('hex')
  const slot = deps.limiter.take(key, deps.now())
  if (!slot.allowed) return deny('rate_limited', 'Too many requests for this token.', Math.ceil(slot.retryAfterMs / 1000))
  const tenant = access.tenant ?? DEVACCESS_TENANT
  if (tenant !== DEVACCESS_TENANT) return deny('unknown_tenant', `Only the "${DEVACCESS_TENANT}" tenant is available.`)
  if (typeof access.case_id !== 'string' || !CASE_ID.test(access.case_id)) {
    return deny('invalid_case_id', 'Case ids look like LUMA-01.')
  }
  return null
}

function fold(caseId: string, events: ParityEvent[]): CaseState {
  let state = initialState(caseId)
  for (const event of events) state = reduce(state, event).state
  return state
}

/** Same rule the decision validator applies: current, unretired preview with a complete verified pass. */
export function isVerified(state: CaseState): boolean {
  const cur = currentAttempt(state)
  const v = cur?.verdict
  return Boolean(cur?.preview && !cur.preview.retired && v && v.status === 'pass' && v.control_status === 'pass' && v.complete)
}

type PreviewData = {
  targets?: { browser?: { url?: string } }
  pr_url?: string
  preflight?: { production_deployment_before?: string | null; production_deployment_after?: string | null }
}

function previewEvent(state: CaseState, attempt: AttemptState | undefined) {
  if (!attempt?.preview) return undefined
  return state.log.find((e) => e.event_id === attempt.preview!.event_id) as
    | (ParityEvent & { data: PreviewData })
    | undefined
}

/**
 * Whether production stayed unchanged: the latest decision's own statement wins, else the
 * current preview's preflight (production deployment before == after). Null when unknown.
 */
function productionUnchanged(state: CaseState): boolean | null {
  for (let i = state.log.length - 1; i >= 0; i--) {
    const e = state.log[i]
    if (e.kind === 'decision.recorded' && typeof e.data.production_changed === 'boolean') return !e.data.production_changed
  }
  const pf = previewEvent(state, currentAttempt(state))?.data.preflight
  if (pf?.production_deployment_before && pf.production_deployment_after) {
    return pf.production_deployment_before === pf.production_deployment_after
  }
  return null
}

/** The latest verdict per attempt; only the current attempt's verdict can count. */
const verdictsOf = (state: CaseState) =>
  state.attempts.flatMap((a) =>
    a.verdict
      ? [
          {
            attempt: a.attempt,
            preview_revision: a.preview_revision,
            status: a.verdict.status,
            control_status: a.verdict.control_status,
            complete: a.verdict.complete,
            missing: a.verdict.missing,
            reason: a.verdict.reason,
            run_id: a.verdict.run_id,
            at: a.verdict.at,
            historical: a.attempt !== state.current_attempt,
          },
        ]
      : [],
  )

export type CaseSummary = ReturnType<typeof summarize>

function summarize(state: CaseState, eventCount: number) {
  const cur = currentAttempt(state)
  const pv = previewEvent(state, cur)
  return {
    tenant: DEVACCESS_TENANT,
    case_id: state.case_id,
    status: caseStatus(state),
    verified: isVerified(state),
    event_count: eventCount,
    issue: state.issue
      ? {
          failed_check: state.issue.failed_check,
          expected_rule: state.issue.expected_rule,
          allowed_scope: state.issue.allowed_scope,
          source_revision: state.issue.source_revision,
          opened_at: state.issue.at,
        }
      : null,
    current_attempt: cur
      ? {
          attempt: cur.attempt,
          status: cur.status,
          reason: cur.reason,
          preview_revision: cur.preview_revision,
          origin: cur.preview?.origin ?? null,
          preview_url: pv?.data.targets?.browser?.url ?? cur.preview?.isolated_target ?? null,
          preview_retired: cur.preview?.retired ?? null,
          pr_url: cur.preview?.pr_url ?? null,
        }
      : null,
    verdicts: verdictsOf(state),
    review_requested: Boolean(state.review),
    decision: state.decision
      ? {
          decision: state.decision.decision,
          outcome: state.decision.outcome,
          attempt: state.decision.attempt,
          preview_revision: state.decision.preview_revision,
          at: state.decision.at,
        }
      : null,
    rejected_decisions: state.decisions.filter((d) => d.outcome === 'rejected').map((d) => ({
      decision: d.decision,
      reason_code: d.reason_code ?? null,
      at: d.at,
    })),
    escalated: state.escalated ?? null,
    production_unchanged: productionUnchanged(state),
    website_path: `/case/${state.case_id}`,
  }
}

async function load(deps: DevAccessDeps, caseId: string) {
  const events = await deps.listEvents(caseId)
  return events.length === 0 ? null : { events, state: fold(caseId, events) }
}

const notFound = () => deny('case_not_found', 'No recorded events for this case in the sample tenant.')

/** Redacted summary of one case. */
export async function getCase(deps: DevAccessDeps, access: Access): Promise<ToolResult<CaseSummary>> {
  const denied = gate(deps, access)
  if (denied) return denied
  const loaded = await load(deps, access.case_id)
  if (!loaded) return notFound()
  return { ok: true, data: redact(summarize(loaded.state, loaded.events.length)) }
}

export type EvidenceList = {
  tenant: string
  case_id: string
  count: number
  total: number
  /** Event ids the reducer marked historical (an older attempt or a stale verdict). */
  historical_event_ids: string[]
  events: ParityEvent[]
}

/** The case's events in arrival order, redacted; optionally one kind, capped at {@link MAX_EVIDENCE}. */
export async function listEvidence(
  deps: DevAccessDeps,
  access: Access & { kind?: string; limit?: number },
): Promise<ToolResult<EvidenceList>> {
  const denied = gate(deps, access)
  if (denied) return denied
  const loaded = await load(deps, access.case_id)
  if (!loaded) return notFound()
  const limit = Math.max(1, Math.min(MAX_EVIDENCE, Math.floor(access.limit ?? MAX_EVIDENCE)))
  const matching = access.kind ? loaded.events.filter((e) => e.kind === access.kind) : loaded.events
  const events = matching.slice(-limit)
  return {
    ok: true,
    data: redact({
      tenant: DEVACCESS_TENANT,
      case_id: access.case_id,
      count: events.length,
      total: loaded.events.length,
      historical_event_ids: loaded.state.historical,
      events,
    }),
  }
}

export const REVIEW_GATES = [
  'The approved Board task for this case is the only authorization for repair work; a request made here is not.',
  'Factory works only inside the issue\'s allowed scope; the scope gate rejects patches to expected values, tests or the offer policy.',
  'Each attempt gets its own isolated preview; production is never touched.',
  'An independent retest (not the repairer) must return a complete verified pass on the current preview.',
  'The merchant then decides on the website; approval only permits human release review.',
] as const

export type ProposalAnswer = {
  tenant: string
  case_id: string
  /** Always false: this interface never starts, claims or changes anything. */
  started: false
  status: 'not_started'
  case_status: string
  verified: boolean
  next_gate: string
  gates: readonly string[]
  website_path: string
  board_thread_ref: string | null
}

function nextGate(state: CaseState): string {
  const status = caseStatus(state)
  switch (status) {
    case 'open':
      return 'No approved Board task yet: open the issue on the website so the merchant can approve one.'
    case 'claiming':
    case 'repairing':
      return 'A repair attempt is already in progress for the approved task; wait for its preview.'
    case 'awaiting_retest':
    case 'retest_failed':
    case 'blocked':
      return 'Waiting on the independent retest of the current preview.'
    case 'awaiting_decision':
      return 'Verified: waiting for the merchant\'s decision on the website.'
    case 'decided':
      return 'The merchant has decided this case; a new change needs a new issue and Board task.'
    case 'escalated':
      return 'Escalated after the attempt cap: the merchant must answer on the Board task.'
    case 'closed':
      return 'Closed: a new change needs a new issue and Board task.'
  }
}

/**
 * Asked for a repair proposal. Starts nothing: answers with the review gates a proposal
 * must pass and where this case stands. Denied without a valid merchant token.
 */
export async function requestRepairProposal(
  deps: DevAccessDeps,
  access: Access,
): Promise<ToolResult<ProposalAnswer>> {
  const denied = gate(deps, access)
  if (denied) return denied
  const loaded = await load(deps, access.case_id)
  if (!loaded) return notFound()
  const { state } = loaded
  return {
    ok: true,
    data: redact({
      tenant: DEVACCESS_TENANT,
      case_id: access.case_id,
      started: false,
      status: 'not_started',
      case_status: caseStatus(state),
      verified: isVerified(state),
      next_gate: nextGate(state),
      gates: REVIEW_GATES,
      website_path: `/case/${access.case_id}`,
      board_thread_ref: state.issue?.thread_ref ?? null,
    }),
  }
}
