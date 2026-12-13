/**
 * repairCase: one durable run per (case, fingerprint), started by the inbox with
 * `start(repairCase, [issue], { hook: { token: parity:case:<case>:<fingerprint> } })`.
 *
 * claim the Board task → for each attempt the reducer opens (A1, A2, ...):
 *   set the branch's revision env → repair.claimed → Factory (or the seeded P0 branch)
 *   → poll for the PR → scope gate → wait for the commit's deployment → preflight
 *   → preview.ready → wait for Person 2's retest (hook parity:retest:<case>:<attempt>)
 * → on a verified pass the reducer emits review.requested → wait for Sarah's decision
 *   (hook parity:decision:<case>) → complete or release the Board task.
 *
 * Decisions about attempts, review and decisions come from the reducer's state
 * (snapshotStep), never from hook payloads, which only wake the run.
 */
import { createHook, sleep, type Hook } from 'workflow'
import type { EventOf, ParityEvent } from '@/lib/domain/contract'
import { decisionToken, retestToken } from '@/lib/store/inbox'
import {
  claimStep,
  closeOutStep,
  buildPreviewStep,
  deploymentStatusStep,
  emitStep,
  escalateStep,
  gateStep,
  loadConfig,
  pollPrStep,
  preflightStep,
  productionIdStep,
  renewStep,
  setRevisionEnvStep,
  settleTaskStep,
  snapshotStep,
  triggerFactoryStep,
  type AttemptView,
  type Snapshot,
} from './repair-steps'

const OPERATOR = 'parity-repair'
/** Waits are cut into chunks shorter than the Board's 300 s lease, renewing between them. */
const CHUNK = '4m'
const PR_POLLS = 40 // × 30 s = 20 min
const DEPLOY_POLLS = 30 // × 20 s = 10 min
const RETEST_CHUNKS = 15 // × 4 min = 60 min
const DECISION_CHUNKS = 90 // × 4 min = 6 h
const CLAIM_TRIES = 10 // × 60 s

type AttemptOutcome = 'review' | 'next' | 'stop'

export type RepairResult = {
  status: 'approved' | 'rejected' | 'escalated' | 'stopped'
  attempt?: string
  detail?: string
}

export async function repairCase(issue: EventOf<'issue.opened'>): Promise<RepairResult> {
  'use workflow'

  const caseId = issue.case_id
  const threadRef = issue.data.thread_ref
  const runKey = `${caseId}:${issue.data.fingerprint}`
  const config = await loadConfig()
  let currentAttempt: string | undefined

  const escalate = async (
    attempt: string | undefined,
    reason_code: string,
    question: string,
    answer_owner: string | number = 3,
  ): Promise<RepairResult> => {
    await escalateStep(issue, attempt ?? 'A0', reason_code, question, answer_owner)
    return { status: 'escalated', attempt, detail: reason_code }
  }

  let result: RepairResult
  try {
    result = await run()
  } catch (error) {
    // A step that ran out of retries: record it on the case instead of failing silently.
    result = await escalate(currentAttempt, 'pipeline_error', `The repair pipeline failed: ${(error as Error).message}`)
  }
  // Approved/rejected runs settled the task in finish(); anything else hands it back.
  if (result.status === 'escalated' || result.status === 'stopped') {
    try {
      await closeOutStep(caseId, threadRef, runKey)
    } catch {
      // The Board refused (e.g. someone else holds the task): the lease lapses on its own.
    }
  }
  return result

  async function run(): Promise<RepairResult> {
    // 1. Claim the task. If someone else holds it, wait; never compete.
    let claim = await claimStep(threadRef, runKey)
    for (let i = 1; !claim.held && i < CLAIM_TRIES; i++) {
      if (claim.reason !== 'task_claimed' && claim.reason !== 'task_waiting') break
      await sleep('60s')
      claim = await claimStep(threadRef, runKey)
    }
    if (!claim.held)
      return escalate(undefined, 'claim_unavailable', `Board task not claimable: ${claim.reason ?? 'unknown'}`)

    const productionAtStart = await productionIdStep()
    let factoryRuns = 0
    let decisionHook: Hook<ParityEvent> | undefined

    for (let guard = 0; guard < 6; guard++) {
      const snap = await snapshotStep(caseId)
      if (snap.escalated) return { status: 'escalated', detail: 'reducer' }
      if (snap.decision) return finish(snap)
      const current = snap.current
      if (!current) return escalate(undefined, 'no_attempt', 'The case has no current attempt.')

      let outcome: AttemptOutcome
      if (snap.review?.attempt === current.attempt) {
        outcome = 'review'
      } else if (current.status === 'requested') {
        const seeded = config.seedP0 && current.index === 1
        if (!seeded && factoryRuns >= config.maxFactoryAttempts) {
          return escalate(current.attempt, 'max_factory_attempts', `${factoryRuns} Factory attempts used`)
        }
        if (!seeded) factoryRuns++
        currentAttempt = current.attempt
        outcome = await runAttempt(issue, current, seeded, snap, runKey, productionAtStart)
      } else {
        // The current attempt already has a preview: keep waiting for its retest.
        outcome = await waitForRetest(caseId, current.attempt, threadRef, runKey)
      }

      if (outcome === 'stop') return { status: 'stopped', attempt: current.attempt }
      if (outcome === 'next') continue

      // 2. Review: wait for Sarah's decision on the reviewed attempt.
      if (!decisionHook) {
        decisionHook = createHook<ParityEvent>({ token: decisionToken(caseId) })
        const conflict = await decisionHook.getConflict()
        if (conflict)
          return escalate(current.attempt, 'decision_hook_conflict', `Decision hook held by run ${conflict.runId}.`)
      }
      const decided = await waitForDecision(caseId, decisionHook, threadRef, runKey)
      if (decided === 'next') continue
      if (decided === 'stop') return { status: 'stopped', attempt: current.attempt }
      if (decided === 'timeout')
        return escalate(current.attempt, 'decision_timeout', 'No decision within 6 hours.', 'merchant')
      if (decided === 'changes') {
        return escalate(
          current.attempt,
          'changes_requested',
          'Sarah requested changes; a person decides the next attempt.',
          'merchant',
        )
      }
      return finish(await snapshotStep(caseId))
    }
    return escalate(undefined, 'too_many_rounds', 'The run went through more rounds than attempts allow.')
  }

  async function finish(snap: Snapshot): Promise<RepairResult> {
    const d = snap.decision!
    if (d.decision === 'approve_for_release_review') {
      await settleTaskStep(
        threadRef,
        runKey,
        'complete',
        `Approved for release review: ${d.attempt} ${d.preview_revision}. Production unchanged.`,
      )
      return { status: 'approved', attempt: d.attempt }
    }
    await emitStep(issue, d.attempt, 'repair.released', {
      thread_ref: threadRef,
      attempt: d.attempt,
      reason: `decision_${d.decision}`,
    })
    await settleTaskStep(threadRef, runKey, 'release', d.decision)
    return { status: 'rejected', attempt: d.attempt }
  }
}

async function runAttempt(
  issue: EventOf<'issue.opened'>,
  attempt: AttemptView,
  seeded: boolean,
  snap: Snapshot,
  runKey: string,
  productionAtStart: string | null,
): Promise<AttemptOutcome> {
  const caseId = issue.case_id
  const threadRef = issue.data.thread_ref
  const revision = attempt.preview_revision
  const branch = seeded ? `parity/${caseId}/${attempt.attempt}-seeded` : `parity/${caseId}/${attempt.attempt}`

  const reject = async (reason: string, message: string, more: Record<string, unknown> = {}) => {
    await emitStep(issue, attempt.attempt, 'repair.rejected', {
      thread_ref: threadRef,
      attempt: attempt.attempt,
      reason,
      violations: [],
      message: message.slice(0, 500),
      ...more,
    })
    return 'next' as const
  }

  // The seeded branch already exists: label it now. A Factory branch doesn't exist until the
  // Droid pushes, so its env is set once the PR is found (buildPreviewStep).
  if (seeded) await setRevisionEnvStep(branch, revision)

  const claimed = await emitStep(issue, attempt.attempt, 'repair.claimed', {
    thread_ref: threadRef,
    attempt: attempt.attempt,
    operator: OPERATOR,
    source_revision: attempt.source_revision,
    fingerprint: issue.data.fingerprint,
    claim_ref: `board:${threadRef}`,
    attempt_reason: attempt.reason,
    ...(attempt.parent_attempt ? { parent_attempt: attempt.parent_attempt } : {}),
    origin: seeded ? 'seeded_by_team' : 'factory',
  })
  // e.g. source_mismatch: the reducer moved on (a newer source) before this attempt started.
  if (claimed.outcome === 'rejected' || claimed.outcome === 'duplicate') return 'next'

  if (!seeded) {
    const prior = snap.attempts.filter((a) => a.index < attempt.index)
    await triggerFactoryStep(issue, attempt, branch, prior)
  }

  // Poll for the PR, renewing the claim each time.
  let pr = null as Awaited<ReturnType<typeof pollPrStep>>['pr']
  for (let i = 0; i < PR_POLLS; i++) {
    const r = await pollPrStep(branch, threadRef, runKey)
    if (!r.claim.held) return 'stop'
    pr = r.pr
    if (pr) break
    await sleep('30s')
  }
  if (!pr) return reject('no_pr', `No PR from branch ${branch} within 20 minutes`)

  // A newer source revision may have made another attempt current while the Droid worked.
  if (!(await stillCurrent(caseId, attempt.attempt))) return 'next'

  // The Droid stopped to ask (needs_input, cannot_reproduce, out_of_scope): a person answers.
  const report = pr.report
  if (report?.status && report.status !== 'fixed') {
    await escalateStep(
      issue,
      attempt.attempt,
      `droid_${report.status}`,
      report.question ?? `The Factory run ended with status ${report.status} (${pr.htmlUrl}).`,
      'merchant',
    )
    return 'stop'
  }

  const gate = await gateStep(caseId, attempt.attempt, pr)
  const artifactRef = gate.diffUrl
  if (gate.status !== 'pass') {
    return reject(gate.status === 'no_patch' ? 'no_patch' : 'scope_gate', `Scope gate: ${gate.status}`, {
      violations: gate.violations,
      artifact_ref: artifactRef,
      pr_url: pr.htmlUrl,
    })
  }

  // Label the branch and build the attempt's own preview of the PR head, then wait for it.
  const built = await buildPreviewStep(branch, pr.headSha, attempt.attempt, revision)
  let deployment: { id: string; url: string; readyState: string } = built
  for (let i = 0; deployment.readyState !== 'READY' && i < DEPLOY_POLLS; i++) {
    if (['ERROR', 'CANCELED', 'DELETED', 'BLOCKED'].includes(deployment.readyState)) {
      return reject('deployment_failed', `Deployment ${deployment.id} ended ${deployment.readyState}`, {
        pr_url: pr.htmlUrl,
      })
    }
    await sleep('20s')
    const r = await deploymentStatusStep(built.id, threadRef, runKey)
    if (!r.claim.held) return 'stop'
    deployment = r.deployment!
  }
  if (['ERROR', 'CANCELED', 'DELETED', 'BLOCKED'].includes(deployment.readyState)) {
    return reject('deployment_failed', `Deployment ${deployment.id} ended ${deployment.readyState}`, { pr_url: pr.htmlUrl })
  }
  if (deployment.readyState !== 'READY') {
    return reject('deployment_timeout', `Deployment ${built.id} for ${pr.headSha} not READY within 10 minutes`, {
      pr_url: pr.htmlUrl,
    })
  }

  const pre = await preflightStep(deployment.url, revision, productionAtStart)
  if (pre.productionChanged) {
    await escalateStep(
      issue,
      attempt.attempt,
      'production_changed',
      'The store production deployment changed during the repair run.',
      3,
    )
    return 'stop'
  }
  if (!pre.ok)
    return reject('preflight_failed', pre.problems.join('; '), { pr_url: pr.htmlUrl, artifact_ref: artifactRef })

  // Register the retest hook before anyone can see the preview.
  const retestHook = createHook<ParityEvent>({ token: retestToken(caseId, attempt.attempt) })
  const conflict = await retestHook.getConflict()
  if (conflict) return reject('retest_hook_conflict', `Retest hook held by run ${conflict.runId}`)

  if (!(await stillCurrent(caseId, attempt.attempt))) {
    retestHook.dispose()
    return 'next'
  }

  const expiresAt = new Date(Date.parse(pre.checkedAt) + 24 * 3600_000).toISOString()
  const ready = await emitStep(
    issue,
    attempt.attempt,
    'preview.ready',
    {
      thread_ref: threadRef,
      attempt: attempt.attempt,
      source_revision: attempt.source_revision,
      preview_revision: revision,
      isolated_target: deployment.url,
      changed_scope: issue.data.allowed_scope,
      artifact_ref: artifactRef,
      rollback_ref: `discard:${deployment.id}`,
      parent_run_id: issue.run_id,
      fingerprint: issue.data.fingerprint,
      origin: seeded ? 'seeded_by_team' : 'factory',
      deployment_id: deployment.id,
      targets: {
        browser: { url: `${deployment.url}/sample-store` },
        agent_tool: { url: `${deployment.url}/api/sample-store/quote`, method: 'POST' },
      },
      pr_url: pr.htmlUrl,
      diff_url: artifactRef,
      expires_at: expiresAt,
      scope_gate: { status: gate.status, violations: gate.violations, files: gate.files },
      ...(report?.factory_session_ref ? { factory_session_ref: report.factory_session_ref } : {}),
      ...(report?.unchanged_behavior ? { unchanged_behavior: report.unchanged_behavior } : {}),
      ...(report?.remaining_risks ? { remaining_risks: report.remaining_risks } : {}),
      worker_checks: [
        ...(report?.worker_checks ?? []),
        { name: 'preflight', status: 'pass', detail: `revision ${revision} on both paths; production unchanged` },
      ],
      preflight: {
        at: pre.checkedAt,
        observed_revision: pre.revisions.index,
        quotes: pre.quotes,
        production_deployment_before: pre.productionBefore,
        production_deployment_after: pre.productionAfter,
      },
      ...(seeded
        ? {
            summary: {
              customer_impact:
                'Seeded by the team, not a Factory run (artifact seed:overbroad). Expected to fail the returning-shopper control.',
            },
          }
        : report?.customer_impact
          ? { summary: { customer_impact: report.customer_impact } }
          : {}),
    },
    {
      reply: {
        summary: `${attempt.attempt} preview ${revision} ready for independent retest${seeded ? ' (seeded by team)' : ''}`,
        commit: { sha: pr.headSha, title: pr.title },
        deployment: { url: deployment.url, gitSha: pr.headSha },
      },
      attachments: [{ name: `${caseId}-${attempt.attempt}.diff`, text: gate.diffText }],
    },
  )
  if (ready.outcome === 'rejected' || ready.outcome === 'duplicate') {
    retestHook.dispose()
    return 'next'
  }

  const outcome = await waitOnHook(retestHook, RETEST_CHUNKS, caseId, threadRef, runKey, (s) =>
    retestSettled(s, attempt.attempt),
  )
  retestHook.dispose()
  if (outcome === 'timeout') {
    await escalateStep(issue, attempt.attempt, 'retest_timeout', `No retest of ${revision} within 60 minutes.`, 2)
    return 'stop'
  }
  return outcome
}

async function stillCurrent(caseId: string, attempt: string): Promise<boolean> {
  const s = await snapshotStep(caseId)
  return !s.escalated && !s.decision && s.current?.attempt === attempt
}

/** Where the case stands for this attempt after a retest, or null to keep waiting. */
function retestSettled(s: Snapshot, attempt: string): AttemptOutcome | null {
  if (s.escalated || s.decision) return 'stop'
  if (s.review?.attempt === attempt) return 'review'
  if (s.current && s.current.attempt !== attempt) return 'next'
  return null
}

async function waitForRetest(
  caseId: string,
  attempt: string,
  threadRef: string,
  runKey: string,
): Promise<AttemptOutcome> {
  const hook = createHook<ParityEvent>({ token: retestToken(caseId, attempt) })
  const conflict = await hook.getConflict()
  if (conflict) return 'stop'
  const outcome = await waitOnHook(hook, RETEST_CHUNKS, caseId, threadRef, runKey, (s) => retestSettled(s, attempt))
  hook.dispose()
  return outcome === 'timeout' ? 'stop' : outcome
}

async function waitForDecision(
  caseId: string,
  hook: Hook<ParityEvent>,
  threadRef: string,
  runKey: string,
): Promise<'decided' | 'changes' | 'next' | 'timeout' | 'stop'> {
  return waitOnHook(hook, DECISION_CHUNKS, caseId, threadRef, runKey, (s) => {
    if (s.decision) return 'decided' as const
    if (s.escalated) return 'stop' as const
    const last = s.decisions.at(-1)
    if (last?.outcome === 'accepted' && last.decision === 'request_changes') return 'changes' as const
    if (!s.review) return 'next' as const // a newer failing retest: back to the attempt loop
    return null
  })
}

/**
 * Waits for hook payloads in lease-sized chunks, renewing the Board claim between them.
 * Each wake (payload or chunk end) re-reads state; `settled` decides. One pending payload
 * promise is raced until it resolves, as the hooks docs advise for timeouts.
 */
async function waitOnHook<R>(
  hook: Hook<ParityEvent>,
  chunks: number,
  caseId: string,
  threadRef: string,
  runKey: string,
  settled: (s: Snapshot) => R | null,
): Promise<R | 'timeout' | 'stop'> {
  const early = settled(await snapshotStep(caseId))
  if (early !== null) return early
  let pending = hook.then(() => 'event' as const)
  for (let i = 0; i < chunks; i++) {
    const woke = await Promise.race([pending, sleep(CHUNK).then(() => 'tick' as const)])
    if (woke === 'event') pending = hook.then(() => 'event' as const)
    // Renew on every wake, so the next chunk always starts with a fresh 300 s lease.
    const claim = await renewStep(threadRef, runKey)
    if (!claim.held) return 'stop'
    const r = settled(await snapshotStep(caseId))
    if (r !== null) return r
  }
  return 'timeout'
}
