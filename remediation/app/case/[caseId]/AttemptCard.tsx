import { Suspense } from 'react'
import {
  ExternalLink,
  ProvenanceBadge,
  Ref,
  safeHref,
  StatusPill,
  toStatus,
  utc,
  utcTime,
  type Provenance,
  type Status,
} from '@/app/components/status'
import {
  arr,
  attemptStatus,
  obj,
  predatesFactoryFields,
  previewUrl,
  scopeGateOf,
  str,
  type Attempt,
  type Json,
  type TraceEvent,
} from '../_lib/trace'
import { ChangeDiff } from './ChangeDiff'
import { QuoteTable } from './QuoteTable'

const DECISION: Record<string, { status: Status; label: string }> = {
  approve_for_release_review: { status: 'pass', label: 'Approved for release review' },
  reject: { status: 'fail', label: 'Rejected' },
  request_changes: { status: 'review', label: 'Changes requested' },
}

export const LEGACY_SAMPLE_NOTE = 'Sample events predate the Factory fields; see a live case.'

export function provenanceFor(e: TraceEvent, revision: string | undefined, sample: boolean): Provenance {
  if (sample) return { kind: 'sample' }
  return { kind: 'recorded', at: utcTime(e.at), revision: revision ?? '—' }
}

export function OriginBadge({ origin }: { origin: unknown }) {
  if (origin === 'factory') return <span className="badge badge--factory">FACTORY</span>
  if (origin === 'seeded_by_team') return <span className="badge badge--seeded">SEEDED BY TEAM</span>
  return <span className="badge">ORIGIN NOT RECORDED</span>
}

function toneOf(status: unknown): string {
  if (status === 'pass' || status === 'fail' || status === 'blocked' || status === 'review') return status
  return 'idle'
}

/**
 * Worker check words go beyond the verdict vocabulary. `expected_fail` is a pinned test that
 * asserts the old defect, so it is shown as a Fail the worker expected, not as a problem.
 */
function WorkerStatus({ value }: { value: unknown }) {
  if (value === 'expected_fail') return <StatusPill status="fail" label="Expected" />
  if (value === 'skipped' || value === 'not_run') return <StatusPill status="notReached" />
  return <StatusPill status={toStatus(value)} />
}

function asList(value: unknown): string[] {
  if (typeof value === 'string') return value.length > 0 ? [value] : []
  return arr(value).filter((x): x is string => typeof x === 'string' && x.length > 0)
}

function StringList({ items, empty }: { items: string[]; empty: string }) {
  if (items.length === 0) return <p className="small muted">{empty}</p>
  return (
    <ul className="plain-list">
      {items.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
  )
}

function Retest({
  e,
  attemptId,
  sample,
  current,
  open,
}: {
  e: TraceEvent
  attemptId: string
  sample: boolean
  current: boolean
  open: boolean
}) {
  const d = e.data
  const coverage = obj(d.coverage)
  const refs = Object.values(obj(d.observed) ?? {}).flatMap((o) => arr(obj(o)?.evidence_refs))
  const revision = str(d.target_revision) ?? str(d.preview_revision)
  return (
    <div className="stack">
      <div className="step-meta">
        <StatusPill status={toStatus(d.status)} label="Verdict" />
        <StatusPill status={toStatus(d.control_status)} label="Returning-shopper control" />
        {current ? null : <StatusPill status="historical" />}
        <ProvenanceBadge p={provenanceFor(e, revision, sample)} />
      </div>
      <dl className="kv">
        <dt>Reason</dt>
        <dd>
          <Ref value={d.reason} />
        </dd>
        {str(d.blocked_reason) ? (
          <>
            <dt>Blocked because</dt>
            <dd>
              <code>{str(d.blocked_reason)}</code>
            </dd>
          </>
        ) : null}
        <dt>Tested revision</dt>
        <dd>
          <Ref value={revision} />
          {str(d.observed_revision) ? (
            <span className="muted">
              {' '}
              · preview reported <code>{str(d.observed_revision)}</code>
            </span>
          ) : null}
        </dd>
        <dt>Coverage</dt>
        <dd>
          {coverage ? (
            <span className="mono">
              {String(coverage.completed)}/{String(coverage.planned)} completed · {String(coverage.passed)} passed ·{' '}
              {String(coverage.blocked)} blocked · {String(coverage.review)} need review
            </span>
          ) : (
            <StatusPill status="unavailable" />
          )}
        </dd>
        <dt>Retest run</dt>
        <dd>
          <Ref value={e.run_id} />{' '}
          <span className="muted">
            (parent <Ref value={d.parent_run_id} />)
          </span>
        </dd>
        <dt>Evidence</dt>
        <dd>
          {refs.length > 0 ? (
            refs.map((r, i) => (
              <span key={`${String(r)}-${i}`}>
                {i > 0 ? ', ' : ''}
                <Ref value={r} />
              </span>
            ))
          ) : (
            <StatusPill status="unavailable" />
          )}
        </dd>
      </dl>
      <details className="diff-file" open={open}>
        <summary>
          Quotes observed on preview {revision ?? '—'} (attempt {attemptId})
        </summary>
        <div style={{ padding: '0.5rem 0.75rem' }}>
          <QuoteTable
            caption={`Quotes the independent verifier observed on ${revision ?? 'this preview'}, both paths, plus policy expectation`}
            observed={obj(d.observed)}
            expected={obj(d.expected)}
            compareToExpected={d.status === 'fail'}
          />
        </div>
      </details>
    </div>
  )
}

export function AttemptCard({
  attempt,
  sample,
  isLatest,
}: {
  attempt: Attempt
  sample: boolean
  isLatest: boolean
}) {
  const p = attempt.preview?.data
  const revision = str(p?.preview_revision)
  const status = attemptStatus(attempt)
  const legacy = sample && predatesFactoryFields(attempt.preview)
  const gate = scopeGateOf(attempt)
  const preflight = obj(p?.preflight)
  // v1.1 `summary` is a string; tolerate a { customer_impact } object too.
  const summaryText = str(p?.summary) ?? str(obj(p?.summary)?.customer_impact)
  const unchanged = asList(p?.unchanged_behavior)
  const risks = asList(p?.remaining_risks)
  const workerChecks = arr(p?.worker_checks).map(obj).filter((c): c is Json => !!c)
  const prUrl = str(p?.pr_url) ?? str(attempt.rejected?.data.pr_url)
  const url = previewUrl(attempt.preview)
  const agentTarget = obj(obj(p?.targets)?.agent_tool)
  const lastRetest = attempt.retests.at(-1)
  const headingId = `attempt-${attempt.id}`

  return (
    <article className="card" aria-labelledby={headingId}>
      <div className="section-head">
        <h3 id={headingId}>
          Attempt <code>{attempt.id}</code>
          {revision ? (
            <>
              {' '}
              · preview <code>{revision}</code>
            </>
          ) : null}
        </h3>
        <div className="step-meta" style={{ margin: 0 }}>
          {attempt.preview && !legacy ? <OriginBadge origin={p?.origin} /> : null}
          <StatusPill status={status.status} label={status.label} />
          {attempt.retired ? <StatusPill status="historical" label="Preview retired" /> : null}
        </div>
      </div>

      {attempt.claimed ? (
        <p className="small muted" style={{ margin: 0 }}>
          Claimed by <Ref value={attempt.claimed.data.operator} /> from source revision{' '}
          <Ref value={attempt.claimed.data.source_revision} /> at {utc(attempt.claimed.at)}.
        </p>
      ) : null}

      {p?.origin === 'seeded_by_team' ? (
        <p className="notice small" style={{ marginTop: '0.75rem' }}>
          Seeded candidate: the team wrote this patch and sent it through the real pipeline to show that the
          independent retest catches an over-broad fix. It is not a Factory output.
        </p>
      ) : null}

      {/* 1. Independent retest first: the only verdict that counts. */}
      <section
        className={`subsection subsection--independent tone-${toneOf(lastRetest?.data.status)}`}
        aria-label={`Independent retest of attempt ${attempt.id}`}
      >
        <h4 className="step-title" style={{ margin: '0 0 0.5rem' }}>
          Independent retest · independent verifier
        </h4>
        {lastRetest ? (
          attempt.retests
            .toReversed()
            .map((e, i) => (
              <Retest
                key={e.event_id}
                e={e}
                attemptId={attempt.id}
                sample={sample}
                current={i === 0}
                open={(isLatest && i === 0) || e.data.status === 'fail'}
              />
            ))
        ) : (
          <p className="small" style={{ margin: 0 }}>
            <StatusPill status={attempt.preview ? 'pending' : 'notReached'} />{' '}
            {attempt.preview
              ? 'Waiting for the independent verifier to retest this exact preview through both paths.'
              : 'No preview was produced, so there is nothing to retest.'}
          </p>
        )}
      </section>

      {/* 2. The change itself. */}
      <section className="subsection" aria-label={`Change proposed in attempt ${attempt.id}`}>
        <h4 className="step-title" style={{ margin: '0 0 0.5rem' }}>
          The change
        </h4>
        {attempt.rejected ? (
          <p className="notice small">
            <StatusPill status="fail" label="Patch rejected" />{' '}
            <code>{str(attempt.rejected.data.reason) ?? str(attempt.rejected.data.reason_code) ?? 'rejected'}</code>
            {str(attempt.rejected.data.message) ? <> · {str(attempt.rejected.data.message)}</> : null}. No preview
            was made.
          </p>
        ) : null}
        {attempt.escalated ? (
          <p className="notice small">
            <StatusPill status="review" label="Escalated" />{' '}
            {str(attempt.escalated.data.reason_code) ? (
              <>
                <code>{str(attempt.escalated.data.reason_code)}</code> ·{' '}
              </>
            ) : null}
            {str(attempt.escalated.data.question) ?? 'A person must decide the next step.'}
            {attempt.escalated.data.answer_owner !== undefined ? (
              <> · who must answer: {String(attempt.escalated.data.answer_owner)}</>
            ) : null}
          </p>
        ) : null}

        {legacy ? (
          <>
            <dl className="kv">
              <dt>Artifact</dt>
              <dd>
                <Ref value={p?.artifact_ref} />
              </dd>
              <dt>Allowed scope</dt>
              <dd>{str(p?.changed_scope) ?? '—'}</dd>
            </dl>
            <p className="xs muted" style={{ marginBottom: 0 }}>
              {LEGACY_SAMPLE_NOTE}
            </p>
          </>
        ) : (
          <>
            {attempt.preview ? (
              <dl className="kv">
                <dt>Factory session</dt>
                <dd>
                  {str(p?.factory_session_ref) ? (
                    <Ref value={p?.factory_session_ref} />
                  ) : p?.origin === 'seeded_by_team' ? (
                    <span className="muted">None: seeded by the team</span>
                  ) : (
                    <StatusPill status="unavailable" />
                  )}
                </dd>
                <dt>Recorded patch</dt>
                <dd>
                  {safeHref(p?.artifact_ref) ? (
                    <ExternalLink href={p?.artifact_ref}>Open the stored patch</ExternalLink>
                  ) : (
                    <Ref value={p?.artifact_ref} />
                  )}
                </dd>
                <dt>Pull request</dt>
                <dd>
                  <ExternalLink href={prUrl}>Open pull request</ExternalLink>
                </dd>
                <dt>Diff</dt>
                <dd>
                  <ExternalLink href={p?.diff_url}>Open full diff</ExternalLink>
                </dd>
                <dt>Allowed scope</dt>
                <dd>{str(p?.changed_scope) ?? <StatusPill status="unavailable" />}</dd>
                {summaryText ? (
                  <>
                    <dt>Intended effect</dt>
                    <dd>{summaryText}</dd>
                  </>
                ) : null}
              </dl>
            ) : null}

            {gate || attempt.preview ? (
              <div style={{ marginTop: '0.75rem' }}>
                <div className="step-meta">
                  <span className="step-title small">Scope gate</span>
                  {gate?.status === 'pass' ? (
                    <StatusPill status="pass" />
                  ) : gate?.status === 'reject' ? (
                    <StatusPill status="fail" label="Rejected" />
                  ) : gate?.status === 'no_patch' ? (
                    <StatusPill status="fail" label="No patch" />
                  ) : (
                    <StatusPill status="unavailable" />
                  )}
                  <span className="xs muted">Checked by the repair service before any preview is built.</span>
                </div>
                {gate && gate.violations.length > 0 ? (
                  <ul className="plain-list">
                    {gate.violations.map((v, i) => (
                      <li key={i}>
                        <code>{str(v.code) ?? 'violation'}</code>
                        {str(v.path) ? (
                          <>
                            {' '}
                            in <code>{str(v.path)}</code>
                          </>
                        ) : null}
                        : {str(v.message) ?? ''}
                      </li>
                    ))}
                  </ul>
                ) : gate?.status === 'pass' ? (
                  <p className="xs muted" style={{ margin: 0 }}>
                    No violations: only allow-listed files changed, and no tests or expected values were edited.
                  </p>
                ) : null}
              </div>
            ) : null}

            {prUrl || (gate?.files.length ?? 0) > 0 ? (
              <div style={{ marginTop: '0.75rem' }}>
                <Suspense
                  fallback={
                    <p className="small">
                      <StatusPill status="pending" /> Loading the diff…
                    </p>
                  }
                >
                  <ChangeDiff gateFiles={gate?.files ?? []} prUrl={prUrl} />
                </Suspense>
              </div>
            ) : null}

            {unchanged.length > 0 || risks.length > 0 ? (
              <div className="two-col" style={{ marginTop: '0.75rem' }}>
                <div>
                  <h5 className="small" style={{ margin: '0 0 0.25rem' }}>
                    Unchanged behavior
                  </h5>
                  <StringList items={unchanged} empty="Not stated." />
                </div>
                <div>
                  <h5 className="small" style={{ margin: '0 0 0.25rem' }}>
                    Remaining risks
                  </h5>
                  <StringList items={risks} empty="Not stated." />
                </div>
              </div>
            ) : null}
          </>
        )}
      </section>

      {/* 3. Immutable preview. */}
      {attempt.preview ? (
        <section className="subsection" aria-label={`Preview for attempt ${attempt.id}`}>
          <h4 className="step-title" style={{ margin: '0 0 0.5rem' }}>
            Immutable preview
          </h4>
          <dl className="kv">
            <dt>Preview (commit URL)</dt>
            <dd>{url ? <ExternalLink href={url}>{url}</ExternalLink> : <Ref value={p?.isolated_target} />}</dd>
            <dt>Revision</dt>
            <dd>
              <Ref value={revision} /> built from <Ref value={p?.source_revision} />
            </dd>
            {legacy ? null : (
              <>
                <dt>Deployment</dt>
                <dd>
                  <Ref value={p?.deployment_id} />
                </dd>
                {agentTarget ? (
                  <>
                    <dt>Agent tool endpoint</dt>
                    <dd>
                      <code>
                        {str(agentTarget.method) ?? 'POST'} {str(agentTarget.url) ?? '—'}
                      </code>
                    </dd>
                  </>
                ) : null}
                <dt>Expires</dt>
                <dd>{str(p?.expires_at) ? utc(str(p?.expires_at)) : <StatusPill status="unavailable" />}</dd>
              </>
            )}
            <dt>Discard reference</dt>
            <dd>
              <Ref value={p?.rollback_ref} />
            </dd>
          </dl>
        </section>
      ) : null}

      {/* 4. Preflight by the repair service. */}
      {attempt.preview && !legacy ? (
        <section className="subsection" aria-label={`Preflight for attempt ${attempt.id}`}>
          <div className="section-head" style={{ marginBottom: '0.5rem' }}>
            <h4 className="step-title" style={{ margin: 0 }}>
              Preflight · repair service
            </h4>
            {preflight ? (
              <ProvenanceBadge
                p={
                  sample
                    ? { kind: 'sample' }
                    : {
                        kind: 'recorded',
                        at: utcTime(str(preflight.at) ?? attempt.preview.at),
                        revision: str(preflight.observed_revision) ?? revision ?? '—',
                      }
                }
              />
            ) : null}
          </div>
          {preflight ? (
            <>
              <p className="xs muted" style={{ marginTop: 0 }}>
                A reachability check before the preview goes to the independent verifier. It is not a verdict.
              </p>
              <QuoteTable
                caption={`Quotes preview ${revision ?? ''} served during preflight`}
                observed={obj(preflight.quotes)}
                recordedPathsOnly
              />
            </>
          ) : (
            <p className="small" style={{ margin: 0 }}>
              <StatusPill status="unavailable" /> No preflight record on this preview.
            </p>
          )}
        </section>
      ) : null}

      {/* 5. Worker self-checks, below the independent retest. */}
      {attempt.preview && !legacy ? (
        <section className="subsection subsection--self" aria-label={`Worker self-checks for attempt ${attempt.id}`}>
          <h4 className="step-title" style={{ margin: '0 0 0.25rem' }}>
            Worker checks · self-reported
          </h4>
          <p className="xs muted" style={{ marginTop: 0 }}>
            The Factory worker ran these on its own change. They are not evidence that the fix works; the independent
            retest above is.
          </p>
          {workerChecks.length > 0 ? (
            <ul className="check-list">
              {workerChecks.map((c, i) => (
                <li key={`${str(c.name) ?? 'check'}-${i}`}>
                  <WorkerStatus value={c.status} />
                  <span>{str(c.name) ?? 'Unnamed check'}</span>
                  {str(c.detail) ? <span className="muted xs">{str(c.detail)}</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="small" style={{ margin: 0 }}>
              <StatusPill status="unavailable" /> None reported.
            </p>
          )}
        </section>
      ) : null}

      {/* 6. Review and decision. */}
      {attempt.reviewRequested || attempt.decisions.length > 0 || attempt.validations.length > 0 ? (
        <section className="subsection" aria-label={`Review and decision for attempt ${attempt.id}`}>
          <h4 className="step-title" style={{ margin: '0 0 0.5rem' }}>
            Review and decision
          </h4>
          <ul className="check-list">
            {attempt.reviewRequested ? (
              <li>
                <StatusPill status="review" label="Review requested" />
                <span>
                  for <Ref value={attempt.reviewRequested.data.attempt} /> ·{' '}
                  <Ref value={attempt.reviewRequested.data.preview_revision} />, after passing retest run{' '}
                  <Ref value={attempt.reviewRequested.data.retest_run_id} />
                </span>
                <span className="xs muted">{utc(attempt.reviewRequested.at)}</span>
              </li>
            ) : null}
            {attempt.decisions.map((d) => {
              const dec = DECISION[String(d.data.decision)] ?? { status: 'unavailable' as Status, label: 'Decision' }
              return (
                <li key={d.event_id}>
                  <StatusPill status={dec.status} label={dec.label} />
                  <span>
                    by <Ref value={d.data.reviewer} /> on <Ref value={d.data.preview_revision} />
                    {d.data.production_changed === false ? <> · merchant recorded: live store not modified</> : null}
                    {d.data.production_changed === true ? <> · merchant recorded: live store modified</> : null}
                  </span>
                  {str(d.data.reason) ? <span className="muted xs">“{str(d.data.reason)}”</span> : null}
                  <span className="xs muted">{utc(d.at)}</span>
                </li>
              )
            })}
            {attempt.validations.map((v) => (
              <li key={v.event_id}>
                <StatusPill
                  status={v.data.outcome === 'accepted' ? 'pass' : v.data.outcome === 'rejected' ? 'fail' : 'unavailable'}
                  label={v.data.outcome === 'accepted' ? 'Decision accepted' : 'Decision rejected'}
                />
                {str(v.data.reason_code) ? <code>{str(v.data.reason_code)}</code> : null}
                <span className="xs muted">validated by the repair service · {utc(v.at)}</span>
              </li>
            ))}
          </ul>
          {isLatest ? null : (
            <p className="xs muted" style={{ marginBottom: 0 }}>
              A newer attempt exists; approval applies only to the newest verified preview.
            </p>
          )}
        </section>
      ) : null}

      {/* 7. Retired preview. */}
      {attempt.retired ? (
        <section className="subsection" aria-label={`Retired preview for attempt ${attempt.id}`}>
          <p className="small" style={{ margin: 0 }}>
            Preview <Ref value={attempt.retired.data.preview_revision} /> was retired (reason{' '}
            <Ref value={attempt.retired.data.reason} />) at {utc(attempt.retired.at)}. The baseline stays reachable.
          </p>
        </section>
      ) : null}
    </article>
  )
}
