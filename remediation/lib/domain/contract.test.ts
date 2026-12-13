import { describe, expect, it } from 'vitest'
import sample from '@/fixtures/luma-01.json'
import { KIND_OWNER, parseEvent } from './contract'

const base = sample.events[4] // preview.ready A1 / P0

describe('parseEvent', () => {
  it('parses all 10 sample events', () => {
    expect(sample.events).toHaveLength(10)
    for (const raw of sample.events) {
      const r = parseEvent(raw)
      expect(r, JSON.stringify(r)).toMatchObject({ ok: true })
    }
  })

  it('accepts any 1.x version and v1.1 fields on preview.ready', () => {
    const r = parseEvent({
      ...base,
      version: '1.7',
      data: {
        ...base.data,
        origin: 'seeded_by_team',
        deployment_id: 'dpl_123',
        targets: { browser: { url: 'https://x/sample-store' }, agent_tool: { url: 'https://x/api/sample-store/quote', method: 'POST' } },
        pr_url: 'https://github.com/o/r/pull/1',
        expires_at: '2026-12-14T08:00:00Z',
        worker_checks: [{ name: 'local acceptance probe', status: 'pass' }],
        scope_gate: { status: 'pass', violations: [] },
        unchanged_behavior: ['returning shoppers pay full price'],
        some_future_field: true,
      },
    })
    expect(r.ok).toBe(true)
    if (r.ok) expect((r.event.data as Record<string, unknown>).some_future_field).toBe(true)
  })

  it('rejects an unknown major version', () => {
    expect(parseEvent({ ...base, version: '2.0' })).toMatchObject({ ok: false, reason: 'unknown_major', event_id: base.event_id })
  })

  it('rejects missing identity', () => {
    const { run_id: _drop, ...rest } = base
    expect(parseEvent(rest)).toMatchObject({ ok: false, reason: 'missing_identity' })
    expect(parseEvent({ ...base, case_id: '' })).toMatchObject({ ok: false, reason: 'missing_identity' })
    expect(parseEvent('nope')).toMatchObject({ ok: false, reason: 'not_an_object' })
  })

  it('rejects the wrong owner for a kind', () => {
    expect(parseEvent({ ...base, owner: 2 })).toMatchObject({ ok: false, reason: 'wrong_owner' })
  })

  it('rejects non-UTC time', () => {
    expect(parseEvent({ ...base, at: '2026-12-13T12:04:00-08:00' })).toMatchObject({ ok: false, reason: 'bad_time' })
    expect(parseEvent({ ...base, at: '2026-12-13 20:04' })).toMatchObject({ ok: false, reason: 'bad_time' })
  })

  it('rejects unknown kinds and bad data', () => {
    expect(parseEvent({ ...base, kind: 'repair.merged' })).toMatchObject({ ok: false, reason: 'unknown_kind' })
    expect(parseEvent({ ...base, data: { ...base.data, attempt: '' } })).toMatchObject({ ok: false, reason: 'invalid_data' })
  })

  it("assigns Person 3's new kinds to owner 3 and parses them", () => {
    for (const k of ['repair.rejected', 'repair.escalated', 'repair.released', 'preview.retired', 'review.requested', 'decision.validated', 'connection.updated'] as const) {
      expect(KIND_OWNER[k]).toBe(3)
    }
    const r = parseEvent({
      version: '1.1',
      event_id: 'p3:LUMA-01:A2:review.requested',
      case_id: 'LUMA-01',
      run_id: 'R1',
      kind: 'review.requested',
      owner: 3,
      at: '2026-12-13T20:08:00Z',
      data: { thread_ref: 'sample:board:01', attempt: 'A2', preview_revision: 'P1', retest_run_id: 'R3' },
    })
    expect(r.ok).toBe(true)
  })

  it('accepts the agreed v1.1 preview.ready fields (UI/pipeline names)', () => {
    const r = parseEvent({
      ...base,
      version: '1.1',
      data: {
        ...base.data,
        origin: 'factory',
        factory_session_ref: 'factory:sess_1',
        pr_url: 'https://github.com/o/r/pull/2',
        diff_url: 'https://github.com/o/r/pull/2.diff',
        deployment_id: 'dpl_1',
        expires_at: '2026-12-14T08:00:00Z',
        summary: { customer_impact: 'New shoppers asking an agent now get $31.99.', technical: 'reuse rule' },
        unchanged_behavior: ['returning shoppers pay $39.99'],
        remaining_risks: ['other promotions untested'],
        worker_checks: [{ name: 'droid stop hook probe', status: 'pass', detail: '3199/3999' }],
        scope_gate: { status: 'pass', violations: [], files: [{ path: 'lib/store/agent-quote.ts', status: 'modified', patch: '@@' }] },
        preflight: {
          at: '2026-12-13T20:06:50Z',
          observed_revision: 'P0',
          quotes: { new: { browser: { line_cents: 3199, discount_cents: 800, shipping_cents: 0, base_cents: 3999 } } },
          production_deployment_before: 'dpl_prod',
          production_deployment_after: 'dpl_prod',
        },
      },
    })
    expect(r, JSON.stringify(r)).toMatchObject({ ok: true })
    expect(parseEvent({ ...base, data: { ...base.data, origin: 'someone_else' } })).toMatchObject({ ok: false, reason: 'invalid_data' })
  })

  it('parses the P3 kinds with the agreed field names, and requires thread_ref', () => {
    const p3 = (kind: string, data: Record<string, unknown>) =>
      parseEvent({ version: '1.1', event_id: `p3:LUMA-01:A1:${kind}`, case_id: 'LUMA-01', run_id: 'R1', kind, owner: 3, at: '2026-12-13T20:04:00Z', data })
    const t = { thread_ref: 'sample:board:01' }
    expect(p3('repair.rejected', { ...t, attempt: 'A1', reason: 'scope_gate', violations: [{ code: 'LITERAL_AMOUNT', message: 'x' }] }).ok).toBe(true)
    expect(p3('repair.escalated', { ...t, attempt: 'A1', question: 'Which rule applies?', answer_owner: 'merchant' }).ok).toBe(true)
    expect(p3('preview.retired', { ...t, attempt: 'A1', preview_revision: 'P0', reason: 'undo_rehearsal' }).ok).toBe(true)
    expect(p3('review.requested', { ...t, attempt: 'A2', preview_revision: 'P1', retest_run_id: 'R3' }).ok).toBe(true)
    expect(p3('decision.validated', { ...t, attempt: 'A2', preview_revision: 'P1', outcome: 'rejected', reason_code: 'revision_not_current' }).ok).toBe(true)
    expect(p3('connection.updated', { ...t, connection: 'factory', status: 'ready' }).ok).toBe(true)
    expect(p3('review.requested', { attempt: 'A2', preview_revision: 'P1', retest_run_id: 'R3' })).toMatchObject({ ok: false, reason: 'invalid_data' })
  })

  it('accepts the optional additions on decision.recorded and retest.checked', () => {
    const d = sample.events[9]
    expect(parseEvent({ ...d, data: { ...d.data, reason: 'looks right', thread_ref: 'sample:board:01', retest_run_id: 'R3' } }).ok).toBe(true)
    const t = sample.events[8]
    expect(parseEvent({ ...t, data: { ...t.data, observed_revision: 'P1', fingerprint: 'x' } }).ok).toBe(true)
  })
})
