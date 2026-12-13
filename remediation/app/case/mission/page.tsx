import type { Metadata } from 'next'
import { Shell } from '@/app/components/Shell'
import {
  ExternalLink,
  ProvenanceBadge,
  Ref,
  StatusPill,
  utc,
  utcTime,
  type Status,
} from '@/app/components/status'
import mission from './mission.json'

export const metadata: Metadata = { title: `${mission.title} · Parity` }

type Item = { status?: string | null }

function statusOf(value: unknown): Status {
  switch (value) {
    case 'pass':
    case 'fail':
    case 'blocked':
    case 'review':
    case 'pending':
    case 'unavailable':
      return value
    default:
      return 'pending'
  }
}

function count(items: Item[], s: Status) {
  return items.filter((i) => statusOf(i.status) === s).length
}

/** One badge for the page: SAMPLE or RECORDED once real; a Pending pill while the run is in progress. */
function PageBadge() {
  if (mission.provenance === 'sample') return <ProvenanceBadge p={{ kind: 'sample' }} />
  if (mission.provenance === 'recorded' && mission.recorded_at) {
    return (
      <ProvenanceBadge
        p={{ kind: 'recorded', at: utcTime(mission.recorded_at), revision: mission.revision ?? '—' }}
      />
    )
  }
  return <StatusPill status="pending" />
}

export default function Case2Page() {
  const pending = statusOf(mission.status) === 'pending'
  const assertions = mission.assertions
  const features = mission.features

  return (
    <Shell current="case2">
      <div className="section-head">
        <h1 className="page-title">{mission.title}</h1>
        <PageBadge />
      </div>
      <p className="lede">
        A second store, Driftwell, with three bugs, handled by a Factory Workstream run: each bug fixed and checked
        against its validation checks, with the result delivered as one pull request and an isolated preview.
      </p>

      {pending ? (
        <p className="notice notice--accent small">
          <StatusPill status="pending" /> The Workstream run is still in progress. When it finishes, this page lists
          each bug it fixed, the result of every validation check, and the pull request.
        </p>
      ) : null}

      <section className="section card" aria-labelledby="case2-overview">
        <div className="section-head">
          <h2 id="case2-overview">Overview</h2>
          <StatusPill status={statusOf(mission.status)} />
        </div>
        <dl className="kv">
          <dt>Case</dt>
          <dd>
            <Ref value={mission.case_id} />
          </dd>
          <dt>Workstream run</dt>
          <dd>{mission.workstream_ref ? <Ref value={mission.workstream_ref} /> : <StatusPill status="pending" />}</dd>
          <dt>Summary</dt>
          <dd>{mission.summary || <StatusPill status="pending" />}</dd>
          <dt>Recorded</dt>
          <dd>{mission.recorded_at ? utc(mission.recorded_at) : <StatusPill status="pending" />}</dd>
        </dl>
      </section>

      <section className="section card" aria-labelledby="case2-bugs">
        <div className="section-head">
          <h2 id="case2-bugs">Bugs fixed</h2>
          <span className="small muted">
            {count(features, 'pass')} of {features.length} verified
          </span>
        </div>
        <ul className="check-list">
          {features.map((f, i) => (
            <li key={`${f.name}-${i}`}>
              <StatusPill status={statusOf(f.status)} />
              <span>{f.name}</span>
              {f.detail ? <span className="muted xs">{f.detail}</span> : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="section card" aria-labelledby="case2-checks">
        <div className="section-head">
          <h2 id="case2-checks">Validation checks</h2>
          <span className="small muted">
            {count(assertions, 'pass')} pass · {count(assertions, 'fail')} fail · {count(assertions, 'pending')} pending
          </span>
        </div>
        <div className="table-wrap" role="region" aria-label="Validation checks" tabIndex={0}>
          <table>
            <caption>Each check the fix had to satisfy, with its result</caption>
            <thead>
              <tr>
                <th scope="col">Check</th>
                <th scope="col">Statement</th>
                <th scope="col">Result</th>
                <th scope="col">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {assertions.map((a) => (
                <tr key={a.id}>
                  <th scope="row">
                    <code>{a.id}</code>
                  </th>
                  <td>{a.text}</td>
                  <td>
                    <StatusPill status={statusOf(a.status)} />
                  </td>
                  <td>{a.evidence_ref ? <Ref value={a.evidence_ref} /> : <span className="muted">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section card" aria-labelledby="case2-pr">
        <div className="section-head">
          <h2 id="case2-pr">Pull request and preview</h2>
          <StatusPill status={statusOf(mission.pr.status)} />
        </div>
        <dl className="kv">
          <dt>Pull request</dt>
          <dd>
            {mission.pr.url ? (
              <ExternalLink href={mission.pr.url}>{mission.pr.title ?? 'Open pull request'}</ExternalLink>
            ) : (
              <StatusPill status="pending" />
            )}
          </dd>
          <dt>Preview</dt>
          <dd>
            {mission.preview.url ? (
              <ExternalLink href={mission.preview.url}>Open preview {mission.preview.revision ?? ''}</ExternalLink>
            ) : (
              <StatusPill status="pending" />
            )}
          </dd>
        </dl>
      </section>
    </Shell>
  )
}
