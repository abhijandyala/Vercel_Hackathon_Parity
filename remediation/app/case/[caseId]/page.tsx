import type { Metadata } from 'next'
import Link from 'next/link'
import { Shell } from '@/app/components/Shell'
import {
  ExternalLink,
  ProvenanceBadge,
  Ref,
  StatusPill,
  toStatus,
  utc,
  utcTime,
  type Provenance,
  type Status,
} from '@/app/components/status'
import { loadCase } from '../_lib/load'
import {
  arr,
  buildTrace,
  featuredAttempt,
  obj,
  previewUrl,
  scopeGateOf,
  str,
  type Trace,
} from '../_lib/trace'
import { AttemptCard, OriginBadge, provenanceFor } from './AttemptCard'
import { QuoteTable } from './QuoteTable'

export async function generateMetadata(props: PageProps<'/case/[caseId]'>): Promise<Metadata> {
  const { caseId } = await props.params
  return { title: `Repair trace · ${decodeURIComponent(caseId)} · Parity` }
}

function pageProvenance(source: 'api' | 'sample' | 'unavailable', trace: Trace): Provenance {
  if (source === 'sample') return { kind: 'sample' }
  const last = trace.events.at(-1)
  if (source === 'unavailable' || !last) return { kind: 'unavailable' }
  const rev =
    str(last.data.preview_revision) ?? str(last.data.target_revision) ?? str(last.data.source_revision) ?? '—'
  return { kind: 'recorded', at: utcTime(last.at), revision: rev }
}

/** "new.agent_tool.discount_cents" → highlight the new-shopper agent row in the finding. */
function failedRow(failedCheck: string | undefined) {
  if (!failedCheck) return undefined
  const [cohort, path] = failedCheck.split('.')
  return cohort && path ? { cohort, path } : undefined
}

function Glance({ trace }: { trace: Trace }) {
  const a = featuredAttempt(trace)
  const p = a?.preview?.data
  const gate = a ? scopeGateOf(a) : undefined
  const url = previewUrl(a?.preview)
  const retest = a?.retests.at(-1)
  const { before, after } = trace.production
  const prodStatus: Status = before && after ? (before === after ? 'pass' : 'fail') : 'unavailable'
  const gateStatus: Status =
    gate?.status === 'pass' ? 'pass' : gate?.status === 'reject' || gate?.status === 'no_patch' ? 'fail' : 'unavailable'

  return (
    <section className="card" aria-labelledby="glance-title">
      <div className="section-head">
        <h2 id="glance-title">At a glance</h2>
        {a ? (
          <span className="small muted">
            Featured attempt <code>{a.id}</code>
          </span>
        ) : null}
      </div>
      <ul className="glance">
        <li>
          <span className="glance__label">1 · Finding</span>
          {trace.finding ? <StatusPill status={toStatus(trace.finding.data.status)} /> : <StatusPill status="pending" />}
          <span>
            {trace.issue ? (
              <>
                Failed check <code>{str(trace.issue.data.failed_check) ?? '—'}</code> on{' '}
                <Ref value={trace.finding?.data.target_revision} />
              </>
            ) : (
              'Waiting for Person 2 to open the issue.'
            )}
          </span>
        </li>
        <li>
          <span className="glance__label">2 · Factory artifact</span>
          {p ? <OriginBadge origin={p.origin} /> : <StatusPill status="notReached" />}
          <span>
            {p ? (
              <>
                Session <Ref value={p.factory_session_ref ?? p.artifact_ref} /> ·{' '}
                <ExternalLink href={p.pr_url}>Pull request</ExternalLink>
              </>
            ) : (
              'No Factory output yet.'
            )}
          </span>
        </li>
        <li>
          <span className="glance__label">3 · Narrow change</span>
          {a ? <StatusPill status={gateStatus} label="Scope gate" /> : <StatusPill status="notReached" />}
          <span>{str(p?.changed_scope) ?? '—'}</span>
        </li>
        <li>
          <span className="glance__label">4 · Immutable preview</span>
          {url ? <StatusPill status="pass" label="Built" /> : <StatusPill status={a ? 'pending' : 'notReached'} />}
          <span>
            {url ? (
              <>
                <ExternalLink href={url}>Open preview {str(p?.preview_revision) ?? ''}</ExternalLink>
              </>
            ) : (
              <Ref value={p?.isolated_target} />
            )}
          </span>
        </li>
        <li>
          <span className="glance__label">5 · Independent retest</span>
          {retest ? (
            <StatusPill status={toStatus(retest.data.status)} />
          ) : (
            <StatusPill status={a?.preview ? 'pending' : 'notReached'} />
          )}
          <span>
            {retest ? (
              <>
                Person 2 on <Ref value={retest.data.target_revision} />, control{' '}
                <StatusPill status={toStatus(retest.data.control_status)} />
              </>
            ) : (
              'Person 2 retests the exact preview; the repair worker never certifies its own fix.'
            )}
          </span>
        </li>
        <li>
          <span className="glance__label">6 · Production unchanged</span>
          <StatusPill status={prodStatus} />
          <span>
            {before || after ? (
              <>
                Production deployment before <Ref value={before} /> · after <Ref value={after} />
              </>
            ) : (
              'Production deployment ids not recorded yet.'
            )}
          </span>
        </li>
        <li>
          <span className="glance__label">Impact</span>
          <StatusPill status="unavailable" label="Not measured" />
          <span>Impact not measured. No sales data is used; quote gaps are shown only as observed.</span>
        </li>
      </ul>
    </section>
  )
}

function EmptyState({ caseId, reason }: { caseId: string; reason?: string }) {
  return (
    <section className="card stack" aria-labelledby="empty-title">
      <h2 id="empty-title">No recorded events yet</h2>
      {reason ? (
        <p className="small">
          <StatusPill status="unavailable" /> {reason}.
        </p>
      ) : (
        <p className="small muted">The repair service has not recorded anything for {caseId} yet.</p>
      )}
      <p className="small">As the case runs, this page fills in, in this order:</p>
      <ol className="plain-list">
        <li>Person 2&rsquo;s finding: the browser and the agent tool quote the same cart differently.</li>
        <li>The Board task, claimed by the repair service as <code>parity-repair</code>.</li>
        <li>Each repair attempt: the Factory session, its pull request and the inline diff.</li>
        <li>The scope gate result and the immutable preview built from that exact commit.</li>
        <li>Person 2&rsquo;s independent retest of that preview, shown above the worker&rsquo;s self-reported checks.</li>
        <li>The merchant&rsquo;s decision, its validation, and proof that production was not modified.</li>
      </ol>
      <p className="small">
        <Link href={`/case/${encodeURIComponent(caseId)}?sample=1`}>View the synthetic sample trace</Link> to see the layout.
      </p>
    </section>
  )
}

export default async function CasePage(props: PageProps<'/case/[caseId]'>) {
  const [{ caseId: rawId }, query] = await Promise.all([props.params, props.searchParams])
  const caseId = decodeURIComponent(rawId)
  const sample = query.sample === '1'
  const loaded = await loadCase(caseId, sample)
  const trace = buildTrace(caseId, loaded.events)
  const prov = pageProvenance(loaded.source, trace)
  const attempts = trace.attempts
  const latestId = attempts.at(-1)?.id
  const casePath = `/case/${encodeURIComponent(caseId)}`
  const finding = trace.finding
  const issue = trace.issue

  return (
    <Shell>
      <div className="section-head">
        <h1 className="page-title">Repair trace · {caseId}</h1>
        <ProvenanceBadge p={prov} />
      </div>
      <p className="lede">
        Read-only record of how one pricing finding became one narrow change, built as an isolated preview,
        retested independently, and decided on, without touching the live storefront.
      </p>
      <p className="small">
        {sample ? (
          <>
            Showing synthetic sample events ({loaded.source === 'sample' ? loaded.from : ''}).{' '}
            <Link href={casePath}>Show recorded events</Link>
          </>
        ) : (
          <>
            Showing events recorded by the repair service. <Link href={`${casePath}?sample=1`}>Show sample data</Link>
          </>
        )}
      </p>
      {sample ? (
        <p className="notice notice--accent small">
          SAMPLE: synthetic example only. References are placeholders; no live runs, approvals or sales are represented.
        </p>
      ) : null}

      {trace.events.length === 0 ? (
        <div className="section">
          <EmptyState caseId={caseId} reason={loaded.source === 'unavailable' ? loaded.reason : undefined} />
        </div>
      ) : (
        <>
          <div className="section">
            <Glance trace={trace} />
          </div>

          <section className="section" aria-labelledby="trace-title">
            <h2 id="trace-title">Timeline</h2>
            <ol className="timeline">
              {trace.runRequested ? (
                <li>
                  <div className="step-meta">
                    <span className="step-title">Check requested</span>
                    <span className="xs muted">{utc(trace.runRequested.at)}</span>
                  </div>
                  <p className="small" style={{ margin: 0 }}>
                    Scenario <code>{str(trace.runRequested.data.scenario) ?? '—'}</code> on store{' '}
                    <Ref value={trace.runRequested.data.store_ref} /> at revision{' '}
                    <Ref value={trace.runRequested.data.target_revision} />, shoppers{' '}
                    {arr(trace.runRequested.data.cohort).map(String).join(' and ') || '—'}.
                  </p>
                </li>
              ) : null}

              {finding || issue ? (
                <li>
                  <article className="card" aria-labelledby="finding-title">
                    <div className="section-head">
                      <h3 id="finding-title">Finding · Person 2</h3>
                      <div className="step-meta" style={{ margin: 0 }}>
                        {finding ? <StatusPill status={toStatus(finding.data.status)} label="Baseline check" /> : null}
                        {finding ? (
                          <ProvenanceBadge p={provenanceFor(finding, str(finding.data.target_revision), sample)} />
                        ) : null}
                      </div>
                    </div>
                    <dl className="kv">
                      {issue ? (
                        <>
                          <dt>Board task</dt>
                          <dd>
                            <Ref value={issue.data.thread_ref} />
                          </dd>
                          <dt>Failed check</dt>
                          <dd>
                            <code>{str(issue.data.failed_check) ?? '—'}</code>
                          </dd>
                          <dt>Policy</dt>
                          <dd>
                            <Ref value={issue.data.expected_rule} />
                          </dd>
                          <dt>Allowed repair scope</dt>
                          <dd>{str(issue.data.allowed_scope) ?? '—'}</dd>
                        </>
                      ) : null}
                      {finding ? (
                        <>
                          <dt>Reason</dt>
                          <dd>
                            <Ref value={finding.data.reason} />
                          </dd>
                        </>
                      ) : null}
                    </dl>
                    {finding ? (
                      <div style={{ marginTop: '1rem' }}>
                        <QuoteTable
                          caption={`Quotes observed on baseline ${str(finding.data.target_revision) ?? ''}, both paths, plus policy expectation`}
                          observed={obj(finding.data.observed)}
                          expected={obj(finding.data.expected)}
                          highlight={failedRow(str(issue?.data.failed_check))}
                        />
                      </div>
                    ) : null}
                  </article>
                </li>
              ) : null}

              {attempts.length > 0 ? (
                <li>
                  <div className="step-meta">
                    <span className="step-title">Board task claimed</span>
                    <span className="xs muted">{utc(attempts[0].claimed?.at)}</span>
                  </div>
                  <p className="small" style={{ margin: 0 }}>
                    Task <Ref value={attempts[0].claimed?.data.thread_ref ?? issue?.data.thread_ref} /> claimed by{' '}
                    <Ref value={attempts[0].claimed?.data.operator} />. Every artifact below is also posted in that
                    task&rsquo;s thread.
                  </p>
                </li>
              ) : null}

              {attempts.map((a) => (
                <li key={a.id}>
                  <AttemptCard attempt={a} sample={sample} isLatest={a.id === latestId} />
                </li>
              ))}

              {trace.other.length > 0 ? (
                <li>
                  <div className="step-meta">
                    <span className="step-title">Other recorded events</span>
                  </div>
                  <ul className="plain-list">
                    {trace.other.map((e) => (
                      <li key={e.event_id}>
                        <code>{e.kind}</code> · {utc(e.at)}
                      </li>
                    ))}
                  </ul>
                </li>
              ) : null}
            </ol>
          </section>

          <section className="section card" aria-labelledby="prod-title">
            <h2 id="prod-title">Live storefront</h2>
            <dl className="kv">
              <dt>Production deployment before</dt>
              <dd>
                <Ref value={trace.production.before} />
              </dd>
              <dt>Production deployment after</dt>
              <dd>
                <Ref value={trace.production.after} />
              </dd>
              <dt>Result</dt>
              <dd>
                {trace.production.before && trace.production.after ? (
                  trace.production.before === trace.production.after ? (
                    <StatusPill status="pass" label="Production unchanged" />
                  ) : (
                    <StatusPill status="fail" label="Production deployment changed" />
                  )
                ) : (
                  <StatusPill status="unavailable" />
                )}
              </dd>
              <dt>Decision record</dt>
              <dd>
                {typeof trace.production.decisionSaysChanged === 'boolean' ? (
                  <>production_changed: {trace.production.decisionSaysChanged ? 'true' : 'false'}</>
                ) : (
                  <StatusPill status="notReached" />
                )}
              </dd>
            </dl>
            <p className="xs muted" style={{ marginBottom: 0 }}>
              Repairs run in a separate public fork; every preview is a separate deployment. Approval means &ldquo;ready
              for release review&rdquo;, not a release.
            </p>
          </section>
        </>
      )}
    </Shell>
  )
}
