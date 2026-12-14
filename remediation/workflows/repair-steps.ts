/**
 * Steps of the repair workflow. Each is short (one or two API calls, well under the
 * 300 s Hobby function limit) and safe to retry: Board writes dedupe by event_id, the
 * event log is write-once, Blob artifacts are write-once, env upserts are idempotent.
 */
import { EMIT_VERSION, KIND_OWNER, type EventOf, type Kind, type ParityEvent } from '@/lib/domain/contract'
import { renderBrief } from '@/lib/domain/brief'
import { p3EventId, nowUtc } from '@/lib/domain/ids'
import { DEFAULT_ALLOWLIST, gatePatch, type GateResult } from '@/lib/domain/scope-gate'
import type { CaseState, DecisionRecord } from '@/lib/domain/state'
import * as board from '@/lib/integrations/board'
import { buildReplyText } from '@/lib/integrations/board'
import { triggerRepair } from '@/lib/integrations/factory'
import { findPrForBranch, getPrFiles } from '@/lib/integrations/github'
import { probeQuote, probeRevision } from '@/lib/integrations/store-probe'
import { createDeploymentForSha, getDeployment, productionDeploymentId, setBranchEnv } from '@/lib/integrations/vercel'
import { artifactBase, artifactUrl } from '@/lib/store/artifacts'
import { objectStore } from '@/lib/store/blobio'
import { isBoardRef, loadState, recordOwn, type PublishExtras } from '@/lib/store/case'

/** Amounts the LUMA-01 check expects; the gate refuses patches that restate them. */
export const LUMA_EXPECTED_CENTS = [3999, 800, 3199, 0, 500]
export const REVISION_ENV = 'NEXT_PUBLIC_STORE_REVISION'

export type RunConfig = { seedP0: boolean; maxFactoryAttempts: number }

export async function loadConfig(): Promise<RunConfig> {
  'use step'
  return { seedP0: process.env.PARITY_SEED_P0 === '1', maxFactoryAttempts: 2 }
}

// ---------------------------------------------------------------- claim

export type ClaimResult = { held: boolean; reason?: string; holder?: string | null }

export async function claimStep(threadRef: string, runKey: string): Promise<ClaimResult> {
  'use step'
  if (!isBoardRef(threadRef)) return { held: true, reason: 'sample_thread' }
  const c = await board.claimTask(threadRef, runKey)
  return c.held ? { held: true } : { held: false, reason: c.reason, holder: c.holder ?? null }
}

/** Renews our lease; if it lapsed and nobody else took the task, claims it again (same token). */
export async function renewStep(threadRef: string, runKey: string): Promise<ClaimResult> {
  'use step'
  if (!isBoardRef(threadRef)) return { held: true }
  const r = await board.renewClaim(threadRef, runKey)
  if (r.held) return { held: true }
  const again = await board.claimTask(threadRef, runKey)
  return again.held ? { held: true, reason: 'reclaimed' } : { held: false, reason: again.reason }
}

export async function settleTaskStep(
  threadRef: string,
  runKey: string,
  how: 'complete' | 'release',
  result: string,
): Promise<string> {
  'use step'
  if (!isBoardRef(threadRef)) return 'sample_thread'
  const r = how === 'complete' ? await board.completeTask(threadRef, runKey, result) : await board.releaseTask(threadRef, runKey)
  return r.ok ? 'ok' : r.reason
}

/**
 * Hands the Board task back when the run ends without a decision, so it doesn't sit claimed
 * until the lease lapses. Escalated: block it for a person (kind needs_input) with the reason.
 * Otherwise (e.g. a stale attempt stopped): release it. A claim that's already over is fine.
 */
export async function closeOutStep(caseId: string, threadRef: string, runKey: string): Promise<string> {
  'use step'
  if (!isBoardRef(threadRef)) return 'sample_thread'
  const state = await loadState(caseId)
  if (state.decision) return 'decided'
  if (state.escalated) {
    const event = state.log.find((e) => e.event_id === state.escalated!.event_id)
    const question = event?.kind === 'repair.escalated' ? event.data.question : ''
    const r = await board.blockTask(threadRef, runKey, `Escalated (${state.escalated.reason_code}): ${question}`, 'needs_input')
    return r.ok ? 'blocked' : r.reason
  }
  const r = await board.releaseTask(threadRef, runKey)
  return r.ok ? 'released' : r.reason
}

// ---------------------------------------------------------------- state

export type AttemptView = {
  attempt: string
  index: number
  preview_revision: string
  status: string
  reason: string
  parent_attempt?: string
  source_revision: string
  verdict?: { status: string; control_status: string; complete: boolean; reason: string; run_id: string }
}

export type Snapshot = {
  source_revision?: string
  current?: AttemptView
  attempts: AttemptView[]
  escalated: boolean
  review?: { attempt: string; preview_revision: string }
  decision?: DecisionRecord
  decisions: DecisionRecord[]
}

function view(state: CaseState): Snapshot {
  const toView = (a: CaseState['attempts'][number]): AttemptView => ({
    attempt: a.attempt,
    index: a.index,
    preview_revision: a.preview_revision,
    status: a.status,
    reason: a.reason,
    parent_attempt: a.parent_attempt,
    source_revision: a.source_revision,
    verdict: a.verdict && {
      status: a.verdict.status,
      control_status: a.verdict.control_status,
      complete: a.verdict.complete,
      reason: a.verdict.reason,
      run_id: a.verdict.run_id,
    },
  })
  const attempts = state.attempts.map(toView)
  return {
    source_revision: state.issue?.source_revision,
    current: attempts.find((a) => a.attempt === state.current_attempt),
    attempts,
    escalated: Boolean(state.escalated),
    review: state.review && { attempt: state.review.attempt, preview_revision: state.review.preview_revision },
    decision: state.decision,
    decisions: state.decisions,
  }
}

export async function snapshotStep(caseId: string): Promise<Snapshot> {
  'use step'
  return view(await loadState(caseId))
}

// ---------------------------------------------------------------- emitting

type OwnKind = Exclude<Kind, 'run.requested' | 'run.checked' | 'issue.opened' | 'retest.checked' | 'decision.recorded'>

/** Builds and records one of our events (deterministic id), with its Board reply. */
export async function emitStep<K extends OwnKind>(
  issue: EventOf<'issue.opened'>,
  attempt: string,
  kind: K,
  data: EventOf<K>['data'],
  extras: PublishExtras = {},
  discriminator?: string,
): Promise<{ event_id: string; outcome: string; reason?: string }> {
  'use step'
  const event = {
    version: EMIT_VERSION,
    event_id: p3EventId(issue.case_id, attempt, kind, discriminator),
    case_id: issue.case_id,
    run_id: issue.run_id,
    kind,
    owner: KIND_OWNER[kind],
    at: nowUtc(),
    data: fitBoardReply(kind, issue.case_id, data, extras),
  } as ParityEvent
  const r = await recordOwn(event, extras)
  return { event_id: event.event_id, outcome: r.outcome, reason: r.reason }
}

/** Board replies must stay under 10,000 characters; keep a margin. */
const REPLY_BUDGET = 9_000

/** Drops inline patches (the full diff stays at diff_url and in the attachment) when the reply would be too long. */
export function fitBoardReply<D>(kind: string, caseId: string, data: D, extras: PublishExtras): D {
  const files = (data as { scope_gate?: { files?: { patch?: string }[] } }).scope_gate?.files
  if (!files?.some((f) => f.patch)) return data
  const probe = { version: EMIT_VERSION, event_id: 'x', case_id: caseId, run_id: 'x', kind, owner: 3, at: 'x', data: data as Record<string, unknown> }
  if (buildReplyText(probe, extras.reply).length <= REPLY_BUDGET) return data
  const d = data as { scope_gate: { files: { patch?: string }[] } }
  return { ...d, scope_gate: { ...d.scope_gate, files: d.scope_gate.files.map((f) => ({ ...f, patch: undefined })) } } as D
}

export async function escalateStep(
  issue: EventOf<'issue.opened'>,
  attempt: string,
  reason_code: string,
  question: string,
  answer_owner: string | number,
) {
  'use step'
  return emitStep(issue, attempt, 'repair.escalated', {
    thread_ref: issue.data.thread_ref,
    attempt,
    question: question.slice(0, 500),
    answer_owner,
    reason_code,
  }, {}, reason_code)
}

// ---------------------------------------------------------------- repair

export async function setRevisionEnvStep(branch: string, revision: string): Promise<void> {
  'use step'
  await setBranchEnv(branch, REVISION_ENV, revision)
}
setRevisionEnvStep.maxRetries = 2

export async function triggerFactoryStep(
  issue: EventOf<'issue.opened'>,
  attempt: AttemptView,
  branch: string,
  prior: AttemptView[],
): Promise<{ status: number; nonce: string }> {
  'use step'
  const brief = renderBrief({
    caseId: issue.case_id,
    attempt: attempt.attempt,
    previewRevision: attempt.preview_revision,
    sourceRevision: attempt.source_revision,
    fingerprint: issue.data.fingerprint,
    threadRef: issue.data.thread_ref,
    failedCheck: issue.data.failed_check,
    expectedRule: issue.data.expected_rule,
    allowedScope: issue.data.allowed_scope,
    allowlist: DEFAULT_ALLOWLIST,
    branch,
    evidenceRefs: issue.data.evidence_refs,
    evidence: [{ label: 'issue.opened', content: issue.data }],
    priorAttempts: prior.map((p) => ({
      attempt: p.attempt,
      preview_revision: p.preview_revision,
      outcome: p.verdict ? `${p.verdict.status}/${p.verdict.control_status}: ${p.verdict.reason}` : p.status,
    })),
  })
  // Keys the fork's Automation fills into parity/brief-template.md; `evidence` is the fenced brief.
  const r = await triggerRepair(brief, {
    case_id: issue.case_id,
    attempt: attempt.attempt,
    branch,
    preview_revision: attempt.preview_revision,
    thread_ref: issue.data.thread_ref,
    fingerprint: issue.data.fingerprint,
    allowed_scope: issue.data.allowed_scope,
    evidence: brief,
  })
  return { status: r.status, nonce: r.nonce }
}
// A retry after a lost 200 could start a second run; one try plus one retry at most.
triggerFactoryStep.maxRetries = 1

/**
 * The Droid's result block: the one fenced ```json object in the PR body (fork AGENTS.md,
 * "Branch, commit, pull request"). Only the keys Parity shows are kept.
 */
export type DroidReport = {
  status?: string
  question?: string | null
  factory_session_ref?: string
  customer_impact?: string
  unchanged_behavior?: string[]
  remaining_risks?: string[]
  worker_checks: { name: string; status: string; detail?: string }[]
  injection_observed?: boolean
}

/** The report is the Droid's free text: cap it so the preview.ready reply always fits the Board. */
const FIELD_MAX = 300
const ITEMS_MAX = 5
const clip = (v: string) => (v.length > FIELD_MAX ? `${v.slice(0, FIELD_MAX - 1)}…` : v)
const strings = (v: unknown): string[] | undefined =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, ITEMS_MAX).map(clip) : undefined
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() !== '' ? clip(v) : undefined)

export function parseDroidReport(body: string): DroidReport | null {
  const blocks = [...body.matchAll(/```json\s*\n([\s\S]*?)\n```/g)]
  if (blocks.length !== 1) return null
  let raw: Record<string, unknown>
  try {
    const parsed: unknown = JSON.parse(blocks[0][1])
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    raw = parsed as Record<string, unknown>
  } catch {
    return null
  }
  const checks = Array.isArray(raw.local_checks) ? raw.local_checks : []
  return {
    status: str(raw.status),
    question: str(raw.question) ?? null,
    factory_session_ref: str(raw.factory_session_id),
    customer_impact: str(raw.customer_impact),
    unchanged_behavior: strings(raw.unchanged_behavior),
    remaining_risks: strings(raw.remaining_risks),
    worker_checks: checks
      .filter((c): c is Record<string, unknown> => Boolean(c) && typeof c === 'object')
      .slice(0, ITEMS_MAX)
      .map((c) => ({
        name: str(c.name) ?? 'check',
        status: str(c.result) ?? 'unknown',
        ...(str(c.notes) ? { detail: str(c.notes) } : {}),
      })),
    injection_observed: raw.injection_observed === true,
  }
}

export type PrInfo = { number: number; headSha: string; htmlUrl: string; title: string; report: DroidReport | null }

/** One poll: renew the claim, then look for the attempt's PR (with the Droid's result block). */
export async function pollPrStep(branch: string, threadRef: string, runKey: string): Promise<{ pr: PrInfo | null; claim: ClaimResult }> {
  'use step'
  const claim = await renewStep(threadRef, runKey)
  const pr = await findPrForBranch(branch)
  return {
    pr: pr && { number: pr.number, headSha: pr.headSha, htmlUrl: pr.htmlUrl, title: pr.title, report: parseDroidReport(pr.body) },
    claim,
  }
}

export type GateOutcome = GateResult & {
  diffPath: string
  prPath: string
  diffUrl: string
  diffText: string
  /** For the UI's inline diff; patches are dropped when they would push the Board reply past its limit. */
  files: { path: string; status: string; patch?: string }[]
}

/** Board replies carry the event and must stay under 10,000 characters. */
const INLINE_PATCH_BUDGET = 4_000

/** Fetches the PR's files, stores them (write-once), and runs the deterministic scope gate. */
export async function gateStep(caseId: string, attempt: string, pr: PrInfo): Promise<GateOutcome> {
  'use step'
  const files = await getPrFiles(pr.number)
  const gate = gatePatch({
    files: files.map((f) => ({ path: f.path, status: f.status, patch: f.patchMissing ? '' : f.patch })),
    expectedCents: LUMA_EXPECTED_CENTS,
    allowlist: DEFAULT_ALLOWLIST,
  })
  const diffText = files.map((f) => `--- ${f.previousPath ?? f.path}\n+++ ${f.path}\n${f.patch}`).join('\n')
  const base = artifactBase(caseId, attempt)
  const objects = objectStore()
  // Keyed by head SHA so a re-pushed branch gets its own record.
  const diffPath = `${base}/${pr.headSha}.diff`
  const prPath = `${base}/${pr.headSha}.pr.json`
  await objects.putOnce(diffPath, diffText, 'text/plain; charset=utf-8')
  await objects.putOnce(
    prPath,
    JSON.stringify({ number: pr.number, url: pr.htmlUrl, title: pr.title, head_sha: pr.headSha, files: files.map(({ path, status, githubStatus }) => ({ path, status, githubStatus })), gate }, null, 2),
    'application/json',
  )
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
  const diffUrl = host ? `https://${host}${artifactUrl(diffPath)}` : artifactUrl(diffPath)
  const inline = files.reduce((n, f) => n + f.patch.length, 0) <= INLINE_PATCH_BUDGET
  return {
    ...gate,
    diffPath,
    prPath,
    diffUrl,
    diffText: diffText.slice(0, 50_000),
    files: files.map((f) => ({ path: f.path, status: f.status, ...(inline && !f.patchMissing ? { patch: f.patch } : {}) })),
  }
}

export type DeploymentView = { id: string; url: string; readyState: string } | null

/**
 * Once the attempt's branch exists (its PR was found): set the branch-scoped revision env,
 * then build a fresh preview of the PR head with it. The push's own auto-build may predate
 * the env and report the default revision, so the workflow waits on THIS deployment only.
 * Idempotent: setBranchEnv upserts, createDeploymentForSha reuses its own deployment.
 */
export async function buildPreviewStep(
  branch: string,
  sha: string,
  attempt: string,
  revision: string,
): Promise<{ id: string; url: string; readyState: string; created: boolean }> {
  'use step'
  await setBranchEnv(branch, REVISION_ENV, revision)
  const { deployment, created } = await createDeploymentForSha(branch, sha, { parityAttempt: attempt, parityRevision: revision })
  return { id: deployment.id, url: deployment.url, readyState: deployment.readyState, created }
}
buildPreviewStep.maxRetries = 2

/** One poll of the attempt's own deployment, renewing the claim. */
export async function deploymentStatusStep(
  deploymentId: string,
  threadRef: string,
  runKey: string,
): Promise<{ deployment: DeploymentView; claim: ClaimResult }> {
  'use step'
  const claim = await renewStep(threadRef, runKey)
  const d = await getDeployment(deploymentId)
  return { deployment: { id: d.id, url: d.url, readyState: d.readyState }, claim }
}

export async function productionIdStep(): Promise<string | null> {
  'use step'
  return productionDeploymentId()
}

type Amounts = { line_cents: number; discount_cents: number; shipping_cents: number; base_cents: number }

export type Preflight = {
  ok: boolean
  productionChanged: boolean
  problems: string[]
  revisions: { index: string; new: string; returning: string }
  /** Contract `preflight` shape: cohort → path → amounts (the quote API is the agent-tool path). */
  quotes: Record<'new' | 'returning', { agent_tool: Amounts }>
  productionBefore: string | null
  productionAfter: string | null
  checkedAt: string
}

const amounts = (q: Amounts): Amounts => ({
  line_cents: q.line_cents,
  discount_cents: q.discount_cents,
  shipping_cents: q.shipping_cents,
  base_cents: q.base_cents,
})

/** Both paths on the immutable URL report the attempt's revision; production is untouched. */
export async function preflightStep(url: string, expectedRevision: string, productionAtStart: string | null): Promise<Preflight> {
  'use step'
  const [index, qNew, qReturning, prodNow] = await Promise.all([
    probeRevision(url),
    probeQuote(url, 'new'),
    probeQuote(url, 'returning'),
    productionDeploymentId(),
  ])
  const problems: string[] = []
  const revisions = { index, new: qNew.revision, returning: qReturning.revision }
  for (const [path, rev] of Object.entries(revisions)) {
    if (rev !== expectedRevision) problems.push(`${path} reports revision ${rev}, expected ${expectedRevision}`)
  }
  for (const [cohort, q] of [['new', qNew], ['returning', qReturning]] as const) {
    if (q.quote.next_action !== 'review_cart') problems.push(`${cohort} quote next_action is ${String(q.quote.next_action)}, expected review_cart`)
  }
  const productionChanged = prodNow !== productionAtStart
  if (productionChanged) problems.push('production deployment changed during the run')
  return {
    ok: problems.length === 0,
    productionChanged,
    problems,
    revisions,
    quotes: { new: { agent_tool: amounts(qNew.quote) }, returning: { agent_tool: amounts(qReturning.quote) } },
    productionBefore: productionAtStart,
    productionAfter: prodNow,
    checkedAt: nowUtc(),
  }
}
