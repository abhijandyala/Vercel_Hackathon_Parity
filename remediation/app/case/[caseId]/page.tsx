import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Shell } from '@/app/components/Shell'
import {
  ExternalLink,
  ProvenanceBadge,
  Ref,
  StatusPill,
  formatCents,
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
  predatesFactoryFields,
  previewUrl,
  productionProof,
  scopeGateOf,
  str,
  type TraceEvent,
  type Trace,
} from '../_lib/trace'
import { AttemptCard, LEGACY_SAMPLE_NOTE, OriginBadge, provenanceFor } from './AttemptCard'
import { QuoteTable } from './QuoteTable'

/** Cases the trace is expected to show even before any event arrives. */
const KNOWN_CASES = new Set(['LUMA-01'])

const COHORT_WORDS: Record<string, string> = { new: 'a new shopper', returning: 'a returning shopper' }

/** Route params arrive percent-encoded; a malformed escape is a bad URL, so 404. */
function decodeCaseId(raw: string): string {
  try {
    return decodeURIComponent(raw)
  } catch {
    notFound()
  }
}

export async function generateMetadata(props: PageProps<'/case/[caseId]'>): Promise<Metadata> {
  const { caseId } = await props.params
  return { title: `Repair trace · ${decodeCaseId(caseId)} · Parity` }
}

function pageProvenance(source: 'store' | 'sample' | 'unavailable', trace: Trace): Provenance {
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

/** The bug in words, quoting only recorded amounts for one shopper on both paths. */
function bugInWords(finding: TraceEvent | undefined, issue: TraceEvent | undefined): string | undefined {
  const row = failedRow(str(issue?.data.failed_check))
  if (!finding || !row) return undefined
  const o = obj(obj(finding.data.observed)?.[row.cohort])
  const browser = obj(o?.browser)?.line_cents
  const agent = obj(o?.agent_tool)?.line_cents
  const expected = obj(obj(finding.data.expected)?.[row.cohort])?.line_cents
  if (typeof browser !== 'number' || typeof agent !== 'number') return undefined
  const who = COHORT_WORDS[row.cohort] ?? `the ${row.cohort} shopper`
  const policy = str(issue?.data.expected_rule)
  return (
    `For ${who} buying the same cart, the browser quoted ${formatCents(browser)} but the AI agent's quote tool ` +
    `returned ${formatCents(agent)}` +
    (typeof expected === 'number' ? `; the ${policy ?? 'store'} policy expects ${formatCents(expected)}.` : '.')
  )
}

function gateStatusOf(status: string | undefined): Status {
  if (status === 'pass') return 'pass'
  if (status === 'reject' || status === 'no_patch') return 'fail'
  return 'unavailable'
}

function ProductionIds({ trace }: { trace: Trace }) {
  const { before, after } = trace.production
  if (before && before === after) {
    return (
      <>
        Production deployment <Ref value={before} /> was the same before and after the repair.
      </>
    )
  }
  return (
    <>
      Production deployment <Ref value={before} /> before, <Ref value={after} /> after.
    </>
  )
}

/** Three-line outcome for judges, built from the recorded events. */
function OutcomeBanner({ trace, sample }: { trace: Trace; sample: boolean }) {
  const a = featuredAttempt(trace)
  const p = a?.preview?.data
  const legacy = sample && predatesFactoryFields(a?.preview)
  const gate = a ? scopeGateOf(a) : undefined
  const retest = a?.retests.at(-1)
  const prod = productionProof(trace)
  return (
    <section className="banner" aria-label="Outcome">
      <ul className="banner__list">
        <li>
          <span className="banner__label">What Factory changed</span>
          {p && !legacy ? (
            <>
              <StatusPill status={gateStatusOf(gate?.status)} label="Scope gate" />
              <span>
                <OriginBadge origin={p.origin} /> {str(p.changed_scope) ?? 'Change recorded'} ·{' '}
                <ExternalLink href={p.pr_url}>Pull request</ExternalLink>
              </span>
            </>
          ) : (
            <>
              <StatusPill status={p ? 'unavailable' : 'pending'} />
              <span>{legacy ? LEGACY_SAMPLE_NOTE : 'No Factory change recorded yet.'}</span>
            </>
          )}
        </li>
        <li>
          <span className="banner__label">Verified independently</span>
          {retest ? (
            <>
              <StatusPill status={toStatus(retest.data.status)} />
              <span>
                The independent verifier retested preview <Ref value={retest.data.target_revision} /> on both shopper
                paths; returning-shopper control <StatusPill status={toStatus(retest.data.control_status)} />
              </span>
            </>
          ) : (
            <>
              <StatusPill status="pending" />
              <span>Waiting for the independent verifier&rsquo;s retest of the preview.</span>
            </>
          )}
        </li>
        <li>
          <span className="banner__label">Live store untouched</span>
          <StatusPill status={prod.status} label={prod.label} />
          <span>
            {prod.basis === 'deployments' ? (
              <ProductionIds trace={trace} />
            ) : prod.basis === 'decision' ? (
              'From the merchant’s decision record; no deployment ids were recorded.'
            ) : (
              'Recorded once the repair service checks production around the preview.'
            )}
          </span>
        </li>
      </ul>
    </section>
  )
}

function Glance({ trace, sample }: { trace: Trace; sample: boolean }) {
  const a = featuredAttempt(trace)
  const p = a?.preview?.data
  const legacy = sample && predatesFactoryFields(a?.preview)
  const gate = a ? scopeGateOf(a) : undefined
  const url = previewUrl(a?.preview)
  const retest = a?.retests.at(-1)
  const prod = productionProof(trace)

  return (
    <section className="card" aria-labelledby="glance-title">
      <div className="section-head">
        <h2 id="glance-title">Evidence chain</h2>
        {a ? (
          <span className="small muted">
            Featured attempt <code>{a.id}</code>
          </span>
        ) : null}
      </div>
      <ul className="glance">
        <li>
          <span className="glance__label">1 · Bug found</span>
          {trace.finding ? <StatusPill status={toStatus(trace.finding.data.status)} /> : <StatusPill status="pending" />}
          <span>
            {trace.issue ? (
              <>
                Failed check <code>{str(trace.issue.data.failed_check) ?? '—'}</code> on{' '}
                <Ref value={trace.finding?.data.target_revision} />
              </>
            ) : (
              'Waiting for the independent verifier to open the issue.'
            )}
          </span>
        </li>
        {legacy ? (
          <li>
            <span className="glance__label">2–3 · Factory fix</span>
            <StatusPill status="notReached" />
            <span>{LEGACY_SAMPLE_NOTE}</span>
          </li>
        ) : (
          <>
            <li>
              <span className="glance__label">2 · Factory fix</span>
              {p ? <OriginBadge origin={p.origin} /> : <StatusPill status="notReached" />}
              <span>
                {p ? (
                  <>
                    {str(p.factory_session_ref) ? (
                      <>
                        Session <Ref value={p.factory_session_ref} />
                      </>
                    ) : p.origin === 'seeded_by_team' ? (
                      'Seeded by the team; no Factory session'
                    ) : (
                      'No Factory session recorded'
                    )}
                    {str(p.pr_url) ? (
                      <>
                        {' '}
                        · <ExternalLink href={p.pr_url}>Pull request</ExternalLink>
                      </>
                    ) : null}
                  </>
                ) : (
                  'No Factory output yet.'
                )}
              </span>
            </li>
            <li>
              <span className="glance__label">3 · Stayed in scope</span>
              {a ? <StatusPill status={gateStatusOf(gate?.status)} label="Scope gate" /> : <StatusPill status="notReached" />}
              <span>{str(p?.changed_scope) ?? '—'}</span>
            </li>
          </>
        )}
        <li>
          <span className="glance__label">4 · Isolated preview</span>
          {a?.preview ? <StatusPill status="pass" label="Built" /> : <StatusPill status={a ? 'pending' : 'notReached'} />}
          <span>
            {url ? (
              <ExternalLink href={url}>Open preview {str(p?.preview_revision) ?? ''}</ExternalLink>
            ) : a?.preview ? (
              <>
                Preview <Ref value={p?.preview_revision} /> at <Ref value={p?.isolated_target} />
              </>
            ) : (
              'No preview yet.'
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
                The independent verifier on <Ref value={retest.data.target_revision} />, control{' '}
                <StatusPill status={toStatus(retest.data.control_status)} />
              </>
            ) : (
              'The independent verifier retests the exact preview; the repair worker never certifies its own fix.'
            )}
          </span>
        </li>
        <li>
          <span className="glance__label">6 · Live store untouched</span>
          <StatusPill status={prod.status} label={prod.label} />
          <span>
            {prod.basis === 'deployments' ? (
              <ProductionIds trace={trace} />
            ) : prod.basis === 'decision' ? (
              'From the merchant’s decision record.'
            ) : (
              'Not recorded yet.'
            )}
          </span>
        </li>
        <li>
          <span className="glance__label">Business impact</span>
          <StatusPill status="unavailable" />
          <span>Impact not measured: no sales data is used, and quote gaps are shown only as observed.</span>
        </li>
      </ul>
    </section>
  )
}

function EmptyState({ caseId, reason }: { caseId: string; reason?: string }) {
  return (
    <section className="card stack" aria-labelledby="empty-title">
      <h2 id="empty-title">No recorded events yet</h2>
      <p className="small muted">
        {reason ? `${reason}. ` : ''}The repair service has not recorded anything for {caseId} yet.
      </p>
      <p className="small">As the case runs, this page fills in, in this order:</p>
      <ol className="plain-list">
        <li>The independent verifier&rsquo;s finding: the browser and the agent tool quote the same cart differently.</li>
        <li>The Board task, claimed by the repair service as <code>parity-repair</code>.</li>
        <li>Each repair attempt: the Factory session, its pull request and the inline diff.</li>
        <li>The scope gate result and the immutable preview built from that exact commit.</li>
        <li>The independent retest of that preview, shown above the worker&rsquo;s self-reported checks.</li>
        <li>The merchant&rsquo;s decision, its validation, and proof that the live store was not modified.</li>
      </ol>
      <p className="small">
        <Link href={`/case/${encodeURIComponent(caseId)}?sample=1`}>View the synthetic sample trace</Link> to see the
        layout.
      </p>
    </section>
  )
}

export default async function CasePage(props: PageProps<'/case/[caseId]'>) {
  const [{ caseId: rawId }, query] = await Promise.all([props.params, props.searchParams])
  const caseId = decodeCaseId(rawId)
  const sample = query.sample === '1'
  const loaded = await loadCase(caseId, sample)
  if (loaded.events.length === 0 && !KNOWN_CASES.has(caseId)) notFound()

  const trace = buildTrace(caseId, loaded.events)
  const attempts = trace.attempts
  const latestId = attempts.at(-1)?.id
  const casePath = `/case/${encodeURIComponent(caseId)}`
  const finding = trace.finding
  const issue = trace.issue
  const bug = bugInWords(finding, issue)
  const prod = productionProof(trace)
  const empty = trace.events.length === 0

  return (
    <Shell current={caseId === 'LUMA-01' ? 'luma' : 'other'} caseId={caseId}>
      <div className="section-head">
        <h1 className="page-title">Repair trace · {caseId}</h1>
        {empty && !sample ? (
          <span className="badge">NO EVENTS YET</span>
        ) : (
          <ProvenanceBadge p={pageProvenance(loaded.source, trace)} />
        )}
      </div>

      {empty ? null : <OutcomeBanner trace={trace} sample={sample} />}

      <p className="lede">
        Read-only record of how one pricing finding became one narrow change, built as an isolated preview, retested
        independently, and decided on, without touching the live storefront.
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

      {empty ? (
        <div className="section">
          <EmptyState caseId={caseId} reason={loaded.source === 'unavailable' ? loaded.reason : undefined} />
        </div>
      ) : (
        <>
          <div className="section">
            <Glance trace={trace} sample={sample} />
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
                      <h3 id="finding-title">Finding · independent verifier</h3>
                      <div className="step-meta" style={{ margin: 0 }}>
                        {finding ? <StatusPill status={toStatus(finding.data.status)} label="Baseline check" /> : null}
                        {finding ? (
                          <ProvenanceBadge p={provenanceFor(finding, str(finding.data.target_revision), sample)} />
                        ) : null}
                      </div>
                    </div>
                    {bug ? <p className="bug-statement">{bug}</p> : null}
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
            <div className="section-head">
              <h2 id="prod-title">Live store untouched</h2>
              <StatusPill status={prod.status} label={prod.label} />
            </div>
            <dl className="kv">
              <dt>Production deployment before</dt>
              <dd>{trace.production.before ? <Ref value={trace.production.before} /> : <span className="muted">Not recorded</span>}</dd>
              <dt>Production deployment after</dt>
              <dd>{trace.production.after ? <Ref value={trace.production.after} /> : <span className="muted">Not recorded</span>}</dd>
              <dt>Merchant&rsquo;s decision record</dt>
              <dd>
                {trace.production.decisionSaysChanged === false
                  ? 'Live store not modified'
                  : trace.production.decisionSaysChanged === true
                    ? 'Live store modified'
                    : 'No decision yet'}
              </dd>
            </dl>
            <p className="xs muted" style={{ marginBottom: 0 }}>
              Repairs run in a separate public fork, and every preview is its own deployment. Approval means &ldquo;ready
              for release review&rdquo;, not a release.
            </p>
          </section>
        </>
      )}
    </Shell>
  )
}
