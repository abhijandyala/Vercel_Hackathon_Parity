import type { Metadata } from 'next'
import { Shell } from '@/app/components/Shell'
import {
  ExternalLink,
  ProvenanceBadge,
  Ref,
  StatusPill,
  utc,
  utcTime,
  type Provenance,
  type Status,
} from '@/app/components/status'
import mission from './mission.json'

export const metadata: Metadata = { title: 'Mission case · Parity' }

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

function provenance(): Provenance {
  if (mission.provenance === 'sample') return { kind: 'sample' }
  if (mission.provenance === 'recorded' && mission.recorded_at) {
    return { kind: 'recorded', at: utcTime(mission.recorded_at), revision: mission.revision ?? '—' }
  }
  return { kind: 'unavailable' }
}

function count(items: Item[], s: Status) {
  return items.filter((i) => statusOf(i.status) === s).length
}

export default function MissionPage() {
  const pending = statusOf(mission.status) === 'pending'
  const assertions = mission.assertions
  const features = mission.features

  return (
    <Shell>
      <div className="section-head">
        <h1 className="page-title">{mission.title}</h1>
        <ProvenanceBadge p={provenance()} />
      </div>
      <p className="lede">
        A second case handled as a Factory Mission: a set of features built against a validation contract, with each
        assertion checked and the result delivered as one pull request.
      </p>

      {pending ? (
        <p className="notice notice--accent small">
          <StatusPill status="pending" /> The Mission is still running. This page fills in when it completes: the
          features it built, each validation-contract assertion with its result, and the pull request.
        </p>
      ) : null}

      <section className="section card" aria-labelledby="mission-overview">
        <div className="section-head">
          <h2 id="mission-overview">Overview</h2>
          <StatusPill status={statusOf(mission.status)} />
        </div>
        <dl className="kv">
          <dt>Case</dt>
          <dd>
            <Ref value={mission.case_id} />
          </dd>
          <dt>Mission</dt>
          <dd>
            <Ref value={mission.mission_ref} />
          </dd>
          <dt>Summary</dt>
          <dd>{mission.summary || <StatusPill status="pending" />}</dd>
          <dt>Recorded</dt>
          <dd>{mission.recorded_at ? utc(mission.recorded_at) : <StatusPill status="pending" />}</dd>
        </dl>
      </section>

      <section className="section card" aria-labelledby="mission-features">
        <div className="section-head">
          <h2 id="mission-features">Features</h2>
          <span className="small muted">
            {count(features, 'pass')} of {features.length} done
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

      <section className="section card" aria-labelledby="mission-contract">
        <div className="section-head">
          <h2 id="mission-contract">Validation contract</h2>
          <span className="small muted">
            {count(assertions, 'pass')} pass · {count(assertions, 'fail')} fail · {count(assertions, 'pending')} pending
          </span>
        </div>
        <div className="table-wrap">
          <table>
            <caption>Each assertion the Mission had to satisfy, with its checked result</caption>
            <thead>
              <tr>
                <th scope="col">Assertion</th>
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

      <section className="section card" aria-labelledby="mission-pr">
        <div className="section-head">
          <h2 id="mission-pr">Pull request and preview</h2>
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
              <ExternalLink href={mission.preview.url}>
                Open preview {mission.preview.revision ?? ''}
              </ExternalLink>
            ) : (
              <StatusPill status="pending" />
            )}
          </dd>
        </dl>
      </section>
    </Shell>
  )
}
