import { describe, expect, it, vi } from 'vitest'
import { parseEvent, type ParityEvent } from '@/lib/domain/contract'
import { initialState, type CaseState } from '@/lib/domain/state'
import { memoryStore } from './blobio'
import { createEventStore } from './events'
import {
  caseToken,
  decisionToken,
  handleSignedEvent,
  ingest,
  rebuild,
  retestToken,
  type InboxDeps,
  type ReduceResult,
} from './inbox'

const issue = {
  version: '1.0',
  event_id: 'sample-event-03',
  case_id: 'LUMA-01',
  run_id: 'R1',
  kind: 'issue.opened',
  owner: 2,
  at: '2026-12-13T20:02:00Z',
  data: {
    thread_ref: 'sample:board:01',
    fingerprint: 'luma|offer|LUMA-100|holiday|US|new|agent_quote',
    failed_check: 'new.agent_tool.discount_cents',
    evidence_refs: ['sample:B1:new:browser'],
    expected_rule: 'HOLIDAY-1',
    allowed_scope: 'Isolated agent quote promotion calculation only',
  },
}

const line = (line_cents: number, discount_cents: number, shipping_cents: number) => ({
  variant: 'LUMA-100',
  quantity: 1,
  currency: 'USD',
  base_cents: 3999,
  discount_cents,
  line_cents,
  shipping_cents,
  tax_included: false,
  next_action: 'review_cart',
})

const retest = {
  version: '1.1',
  event_id: 'p2:LUMA-01:A2:retest',
  case_id: 'LUMA-01',
  run_id: 'R3',
  kind: 'retest.checked',
  owner: 2,
  at: '2026-12-13T20:10:00Z',
  data: {
    parent_run_id: 'R1',
    thread_ref: 'sample:board:01',
    attempt: 'A2',
    preview_revision: 'P1',
    scenario: 'holiday_offer',
    snapshot: 'HOLIDAY-1',
    target_revision: 'P1',
    status: 'pass',
    expected: { new: line(3199, 800, 0) },
    observed: { new: { browser: line(3199, 800, 0), agent_tool: line(3199, 800, 0), evidence_refs: ['a', 'b'] } },
    control_status: 'pass',
    reason: 'match',
    coverage: { planned: 1, completed: 1, passed: 1, blocked: 0, review: 0, discovery: 'out_of_scope' },
  },
}

const decision = {
  version: '1.1',
  event_id: 'p1:LUMA-01:decision:1',
  case_id: 'LUMA-01',
  run_id: 'R4',
  kind: 'decision.recorded',
  owner: 1,
  at: '2026-12-13T20:12:00Z',
  data: {
    reviewer: 'sample:sarah',
    attempt: 'A2',
    preview_revision: 'P1',
    decision: 'approve_for_release_review',
    production_changed: false,
  },
}

function makeDeps(overrides: Partial<InboxDeps> = {}) {
  const store = createEventStore(memoryStore())
  const reduce = vi.fn(
    (state: CaseState, event: ParityEvent): ReduceResult => ({
      state: { ...state, log: [...state.log, event] },
      effects: [],
      outcome: 'applied',
    }),
  )
  const startRepair = vi.fn<InboxDeps['startRepair']>(async () => ({ runId: 'wrun_1', duplicate: false }))
  const resume = vi.fn(async () => ({ runId: 'wrun_1' }) as { runId: string } | null)
  const verify = vi.fn((_raw: string, header: string | null) => header === 'good')
  const deps: InboxDeps = { verify, parse: parseEvent, store, initialState, reduce, startRepair, resume, ...overrides }
  return { deps, store, reduce, startRepair, resume, verify }
}

describe('handleSignedEvent', () => {
  it('rejects a body that is not JSON', async () => {
    const { deps } = makeDeps()
    const r = await handleSignedEvent(deps, '{nope', 'good')
    expect(r.status).toBe(400)
    expect(r.body.reason).toBe('not_json')
  })

  it('refuses owner 3 (our own kind) and unknown writers before checking signatures', async () => {
    const { deps, verify } = makeDeps()
    const r = await handleSignedEvent(deps, JSON.stringify({ ...issue, owner: 3 }), 'good')
    expect(r.status).toBe(403)
    expect(verify).not.toHaveBeenCalled()
  })

  it('verifies with the writer named by owner and rejects a bad signature', async () => {
    const { deps, verify, store } = makeDeps()
    const r = await handleSignedEvent(deps, JSON.stringify(issue), 'bad')
    expect(r.status).toBe(401)
    expect(verify).toHaveBeenCalledWith(JSON.stringify(issue), 'bad', 2)
    expect(await store.list('LUMA-01')).toHaveLength(0)
  })

  it('rejects a missing signature', async () => {
    const { deps } = makeDeps()
    const r = await handleSignedEvent(deps, JSON.stringify(issue), null)
    expect(r.status).toBe(401)
  })

  it('answers 503 when the verifier cannot run (key not configured)', async () => {
    const { deps } = makeDeps({
      verify: () => {
        throw new Error('PARITY_KEY_P2 is not set')
      },
    })
    const r = await handleSignedEvent(deps, JSON.stringify(issue), 'good')
    expect(r.status).toBe(503)
    expect(JSON.stringify(r.body)).not.toContain('PARITY_KEY')
  })

  it('a signed issue.opened is stored and starts the repair once, with the case token', async () => {
    const { deps, store, startRepair } = makeDeps()
    const r = await handleSignedEvent(deps, JSON.stringify(issue), 'good')
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ outcome: 'applied', event_id: 'sample-event-03', run_id: 'wrun_1' })
    expect(startRepair).toHaveBeenCalledTimes(1)
    expect(startRepair.mock.calls[0][1]).toBe(caseToken('LUMA-01', issue.data.fingerprint))
    expect((await store.list('LUMA-01')).map((e) => e.event_id)).toEqual(['sample-event-03'])
  })

  it('a second delivery of the same event_id is a duplicate, stored once, and re-asks start (idempotent by token)', async () => {
    const { deps, startRepair, store } = makeDeps()
    await handleSignedEvent(deps, JSON.stringify(issue), 'good')
    const again = await handleSignedEvent(deps, JSON.stringify(issue), 'good')
    expect(again.body.outcome).toBe('duplicate')
    expect(startRepair).toHaveBeenCalledTimes(2)
    expect(startRepair.mock.calls[1][1]).toBe(startRepair.mock.calls[0][1])
    expect(await store.list('LUMA-01')).toHaveLength(1)
  })

  it('the same event_id with a different payload is a 409 conflict and is not stored', async () => {
    const { deps, store } = makeDeps()
    await handleSignedEvent(deps, JSON.stringify(issue), 'good')
    const tampered = { ...issue, data: { ...issue.data, allowed_scope: 'anything' } }
    const r = await handleSignedEvent(deps, JSON.stringify(tampered), 'good')
    expect(r.status).toBe(409)
    expect(r.body.reason).toBe('event_id_conflict')
    expect((await store.list('LUMA-01'))[0].data).toMatchObject({ allowed_scope: issue.data.allowed_scope })
  })

  it('a wrong-owner kind is invalid (owner 1 writing issue.opened)', async () => {
    const { deps } = makeDeps()
    const r = await handleSignedEvent(deps, JSON.stringify({ ...issue, owner: 1 }), 'good')
    expect(r.status).toBe(422)
    expect(r.body.reason).toBe('wrong_owner')
  })
})

describe('shared secret (Person 2 transport)', () => {
  const verifySecret = (given: string) => given === 'team-secret'

  it('accepts an owner-2 event with the right shared secret and no HMAC', async () => {
    const { deps, verify } = makeDeps({ verifySecret })
    const r = await handleSignedEvent(deps, JSON.stringify(issue), null, 'team-secret')
    expect(r.status).toBe(200)
    expect(r.body.outcome).toBe('applied')
    expect(verify).not.toHaveBeenCalled()
  })

  it('rejects a wrong shared secret', async () => {
    const { deps } = makeDeps({ verifySecret })
    const r = await handleSignedEvent(deps, JSON.stringify(issue), null, 'nope')
    expect(r.status).toBe(401)
  })

  it('never lets the shared secret carry an owner-1 decision', async () => {
    const { deps, store } = makeDeps({ verifySecret })
    const r = await handleSignedEvent(deps, JSON.stringify(decision), null, 'team-secret')
    expect(r.status).toBe(401)
    expect(await store.list('LUMA-01')).toHaveLength(0)
  })
})

describe('ingest', () => {
  it('returns the existing run when the start is a duplicate', async () => {
    const { deps } = makeDeps({ startRepair: async () => ({ runId: 'wrun_owner', duplicate: true }) })
    const r = await ingest(deps, issue)
    expect(r.body).toMatchObject({ outcome: 'applied', run_id: 'wrun_owner', reason: 'run_exists' })
  })

  it('retest.checked resumes the attempt hook', async () => {
    const { deps, resume } = makeDeps()
    const r = await ingest(deps, retest)
    expect(resume).toHaveBeenCalledWith(retestToken('LUMA-01', 'A2'), expect.objectContaining({ event_id: retest.event_id }))
    expect(r.body.hook).toBe('resumed')
  })

  it('decision.recorded resumes the case decision hook; a missing hook is reported, not an error', async () => {
    const resume = vi.fn(async () => null)
    const { deps } = makeDeps({ resume })
    const r = await ingest(deps, decision)
    expect(resume).toHaveBeenCalledWith(decisionToken('LUMA-01'), expect.anything())
    expect(r.status).toBe(200)
    expect(r.body.hook).toBe('not_waiting')
  })

  it('ignores our own owner-3 events coming back from the Board', async () => {
    const { deps, store } = makeDeps()
    const own = {
      version: '1.1',
      event_id: 'p3:LUMA-01:A1:repair.claimed',
      case_id: 'LUMA-01',
      run_id: 'R1',
      kind: 'repair.claimed',
      owner: 3,
      at: '2026-12-13T20:03:00Z',
      data: { thread_ref: 't', attempt: 'A1', operator: 'parity-repair', source_revision: 'B1' },
    }
    const r = await ingest(deps, own)
    expect(r.body.outcome).toBe('ignored')
    expect(await store.list('LUMA-01')).toHaveLength(0)
  })

  it('a reducer rejection is 409 and is not stored', async () => {
    const { deps, store } = makeDeps({
      reduce: (state) => ({ state, effects: [], outcome: 'rejected', reason: 'no_issue' }),
    })
    const r = await ingest(deps, retest)
    expect(r.status).toBe(409)
    expect(await store.list('LUMA-01')).toHaveLength(0)
  })

  it('a rejection the reducer records (failed decision validation) is stored, its effects applied, and the hook woken', async () => {
    const applyEffects = vi.fn(async () => [])
    const effects = [{ type: 'emit' as const, event: { event_id: 'p3:LUMA-01:A2:decision.validated:x' } as ParityEvent }]
    const { deps, store, resume } = makeDeps({
      applyEffects,
      reduce: (state, event) => ({
        state: { ...state, seen: { ...state.seen, [event.event_id]: 'k' } },
        effects,
        outcome: 'rejected',
        reason: 'not_verified',
      }),
    })
    const r = await ingest(deps, decision)
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ outcome: 'rejected', reason: 'not_verified', hook: 'resumed' })
    expect(applyEffects).toHaveBeenCalledWith(effects, expect.objectContaining({ case_id: 'LUMA-01' }))
    expect(resume).toHaveBeenCalledTimes(1)
    expect(await store.list('LUMA-01')).toHaveLength(1)
  })

  it('a quarantined event is stored but triggers nothing', async () => {
    const { deps, store, resume } = makeDeps({
      reduce: (state) => ({ state, effects: [], outcome: 'quarantined', reason: 'waiting_for_parent' }),
    })
    const r = await ingest(deps, retest)
    expect(r.status).toBe(202)
    expect(resume).not.toHaveBeenCalled()
    expect(await store.list('LUMA-01')).toHaveLength(1)
  })

  it('reduces the stored log, in order, before the new event', async () => {
    const { deps, reduce } = makeDeps()
    await ingest(deps, issue)
    await ingest(deps, retest)
    const lastState = reduce.mock.calls.at(-1)![0]
    expect(lastState.log.map((e) => e.event_id)).toEqual(['sample-event-03'])
  })
})

describe('event store + rebuild', () => {
  it('keeps arrival order and dedupes by event_id', async () => {
    const store = createEventStore(memoryStore())
    const a = parseEvent(issue)
    const b = parseEvent(retest)
    if (!a.ok || !b.ok) throw new Error('fixtures must parse')
    expect((await store.append(a.event)).appended).toBe(true)
    expect((await store.append(b.event)).appended).toBe(true)
    expect((await store.append(a.event)).appended).toBe(false)
    expect((await store.list('LUMA-01')).map((e) => e.event_id)).toEqual([issue.event_id, retest.event_id])
    expect(await store.list('OTHER')).toEqual([])
  })

  it('rebuild folds the log through reduce', () => {
    const seen: string[] = []
    const state = rebuild(
      {
        initialState,
        reduce: (s, e) => {
          seen.push(e.event_id)
          return { state: s, effects: [], outcome: 'applied' }
        },
      },
      'LUMA-01',
      [issue, retest] as unknown as ParityEvent[],
    )
    expect(state.case_id).toBe('LUMA-01')
    expect(seen).toEqual([issue.event_id, retest.event_id])
  })
})
