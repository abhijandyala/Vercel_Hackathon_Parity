import { describe, expect, it } from 'vitest'
import { canonical, MAX_ATTEMPTS, reduce, replay, type Effect } from './reducer'
import { caseStatus, findAttempt, initialState } from './state'
import { named, project, rng, sampleEvents, shuffle, variant } from './test-helpers'
import { parseEvent, type ParityEvent } from './contract'

const CASE = 'LUMA-01'
const fresh = () => initialState(CASE)
const emitted = (effects: Effect[]) => effects.filter((e): e is Extract<Effect, { type: 'emit' }> => e.type === 'emit').map((e) => e.event)

describe('reduce: the sample case in order', () => {
  const { state, results } = replay(fresh(), sampleEvents())

  it('applies every sample event', () => {
    expect(results.map((r) => r.outcome)).toEqual(Array(10).fill('applied'))
  })

  it('claims once and starts A1 on issue.opened', () => {
    expect(results[2].effects).toEqual([
      { type: 'claim_task', threadRef: 'sample:board:01' },
      { type: 'start_attempt', attempt: 'A1', reason: 'initial' },
    ])
  })

  it('P0 control failure starts A2 (P1) with reason control_failed', () => {
    expect(results[5].effects).toEqual([{ type: 'start_attempt', attempt: 'A2', reason: 'control_failed', parentAttempt: 'A1' }])
    expect(findAttempt(state, 'A2')?.preview_revision).toBe('P1')
  })

  it('verified P1 emits review.requested with a deterministic id and the issue run_id', () => {
    const [ev] = emitted(results[8].effects)
    expect(ev).toMatchObject({
      event_id: 'p3:LUMA-01:A2:review.requested',
      kind: 'review.requested',
      owner: 3,
      run_id: 'R1',
      at: '2026-12-13T20:08:00Z',
      data: { attempt: 'A2', preview_revision: 'P1', retest_run_id: 'R3', thread_ref: 'sample:board:01' },
    })
    expect(results[8].effects).toContainEqual({ type: 'board_post', threadRef: 'sample:board:01', event: ev })
  })

  it('validates the decision and emits decision.validated accepted', () => {
    const [ev] = emitted(results[9].effects)
    expect(ev).toMatchObject({
      event_id: 'p3:LUMA-01:A2:decision.validated:sample-event-10',
      data: { outcome: 'accepted', decision: 'approve_for_release_review', production_changed: false },
    })
    expect(state.decision?.outcome).toBe('accepted')
    expect(caseStatus(state)).toBe('decided')
  })

  it('every event the reducer emits passes parseEvent', () => {
    const n = named()
    const laterFail = variant(n.retestP1, { event_id: 'f', run_id: 'R4', at: '2026-12-13T20:10:00Z' }, { status: 'fail' })
    const claimA3 = variant(n.claimA2, { event_id: 'c3', at: '2026-12-13T20:11:00Z' }, { attempt: 'A3' })
    const previewP2 = variant(n.previewP1, { event_id: 'p2', at: '2026-12-13T20:12:00Z' }, { attempt: 'A3', preview_revision: 'P2' })
    const failP2 = variant(n.retestP0, { event_id: 'r3', at: '2026-12-13T20:13:00Z' }, { attempt: 'A3', preview_revision: 'P2', target_revision: 'P2' })
    const runs = [
      results,
      replay(fresh(), [...sampleEvents().slice(0, 9), variant(n.decision, { event_id: 'd0' }, { attempt: 'A1', preview_revision: 'P0' })]).results,
      replay(fresh(), [...sampleEvents().slice(2, 9), laterFail, claimA3, previewP2, failP2]).results,
    ]
    const all = runs.flatMap((rs) => rs.flatMap((r) => emitted(r.effects)))
    expect(new Set(all.map((e) => e.kind))).toEqual(new Set(['review.requested', 'decision.validated', 'repair.escalated']))
    for (const e of all) expect(parseEvent(JSON.parse(JSON.stringify(e))), e.event_id).toMatchObject({ ok: true })
  })

  it('is pure: the input state is not mutated', () => {
    const s0 = fresh()
    const before = JSON.stringify(s0)
    reduce(s0, sampleEvents()[2])
    expect(JSON.stringify(s0)).toBe(before)
  })
})

describe('TEAM CHECK: replay the same event_id twice', () => {
  it('second delivery of every event is a duplicate with no effects: one claim, one preview', () => {
    const events = sampleEvents()
    const { state, results } = replay(fresh(), [...events, ...events])
    expect(results.slice(10).map((r) => r.outcome)).toEqual(Array(10).fill('duplicate'))
    expect(results.slice(10).every((r) => r.effects.length === 0)).toBe(true)
    const all = results.flatMap((r) => r.effects)
    expect(all.filter((e) => e.type === 'claim_task')).toHaveLength(1)
    expect(state.attempts.filter((a) => a.preview?.preview_revision === 'P1')).toHaveLength(1)
    expect(project(state)).toEqual(project(replay(fresh(), events).state))
  })

  it('immediate double delivery of issue.opened claims once', () => {
    const { issue } = named()
    const r1 = reduce(fresh(), issue)
    const r2 = reduce(r1.state, issue)
    expect(r2.outcome).toBe('duplicate')
    expect(r2.effects).toEqual([])
    expect(r2.state).toBe(r1.state)
  })

  it('a redelivered issue (new event_id, same fingerprint + source) returns the existing attempt', () => {
    const { runChecked, issue } = named()
    const { state } = replay(fresh(), [runChecked, issue])
    const again = reduce(state, variant(issue, { event_id: 'p2-redelivery', at: '2026-12-13T20:02:30Z' }))
    expect(again.outcome).toBe('duplicate')
    expect(again.reason).toBe('existing_attempt')
    expect(again.effects).toEqual([])
    expect(again.state.attempts).toHaveLength(1)
    expect(again.state.current_attempt).toBe('A1')
  })

  it('same event_id with a different payload is rejected (event_id_conflict)', () => {
    const { issue } = named()
    const { state } = replay(fresh(), [issue])
    const r = reduce(state, variant(issue, {}, { failed_check: 'something.else' }))
    expect(r).toMatchObject({ outcome: 'rejected', reason: 'event_id_conflict', effects: [] })
  })
})

describe('TEAM CHECK: P0 result arriving late after P1', () => {
  it('keeps P1 current; the late P0 retest is historical', () => {
    const n = named()
    const order = [n.runRequested, n.runChecked, n.issue, n.claimA1, n.previewP0, n.claimA2, n.previewP1, n.retestP1, n.retestP0, n.decision]
    const { state, results } = replay(fresh(), order)
    expect(results[8]).toMatchObject({ outcome: 'applied', reason: 'historical', effects: [] })
    expect(state.historical).toContain('sample-event-06')
    expect(state.current_attempt).toBe('A2')
    expect(state.review).toMatchObject({ attempt: 'A2', preview_revision: 'P1' })
    expect(state.decision?.outcome).toBe('accepted')
    expect(project(state)).toEqual(project(replay(fresh(), sampleEvents()).state))
  })
})

describe('TEAM CHECK: decision for P0 is rejected', () => {
  const n = named()
  const upToRetest = [n.runRequested, n.runChecked, n.issue, n.claimA1, n.previewP0, n.retestP0, n.claimA2, n.previewP1, n.retestP1]

  it('A1/P0 → revision_not_current', () => {
    const { state } = replay(fresh(), upToRetest)
    const r = reduce(state, variant(n.decision, { event_id: 'decision-p0' }, { attempt: 'A1', preview_revision: 'P0' }))
    expect(r).toMatchObject({ outcome: 'rejected', reason: 'revision_not_current' })
    expect(emitted(r.effects)[0]).toMatchObject({ kind: 'decision.validated', data: { outcome: 'rejected', reason_code: 'revision_not_current' } })
    expect(r.state.decision).toBeUndefined()
    // a rejected decision is remembered: redelivery is a duplicate
    expect(reduce(r.state, variant(n.decision, { event_id: 'decision-p0' }, { attempt: 'A1', preview_revision: 'P0' })).outcome).toBe('duplicate')
  })

  it('A2 named with P0 → revision_mismatch', () => {
    const { state } = replay(fresh(), upToRetest)
    const r = reduce(state, variant(n.decision, { event_id: 'decision-mismatch' }, { preview_revision: 'P0' }))
    expect(r).toMatchObject({ outcome: 'rejected', reason: 'revision_mismatch' })
  })

  it('then the valid P1 decision is still accepted', () => {
    const { state } = replay(fresh(), upToRetest)
    const r1 = reduce(state, variant(n.decision, { event_id: 'decision-p0' }, { attempt: 'A1', preview_revision: 'P0' }))
    const r2 = reduce(r1.state, n.decision)
    expect(r2.outcome).toBe('applied')
    expect(r2.state.decisions.map((d) => d.outcome)).toEqual(['rejected', 'accepted'])
  })
})

describe('TEAM CHECK: P1 evidence removed → no approval', () => {
  const n = named()
  const stripped = (() => {
    const e = variant(n.retestP1, {})
    delete e.data.observed.new.agent_tool
    e.data.observed.new.evidence_refs = ['sample:P1:new:browser']
    return e
  })()

  it('a pass with missing agent evidence does not request review and leaves the case blocked', () => {
    const { state, results } = replay(fresh(), [n.runRequested, n.runChecked, n.issue, n.claimA1, n.previewP0, n.retestP0, n.claimA2, n.previewP1, stripped])
    expect(results[8]).toMatchObject({ outcome: 'applied', reason: 'verification_incomplete' })
    expect(emitted(results[8].effects)).toEqual([])
    expect(state.review).toBeUndefined()
    expect(findAttempt(state, 'A2')?.verdict?.missing).toEqual(expect.arrayContaining(['new.agent_tool: not observed']))
    expect(caseStatus(state)).toBe('blocked')
    const d = reduce(state, n.decision)
    expect(d).toMatchObject({ outcome: 'rejected', reason: 'verification_incomplete' })
    expect(d.state.decision).toBeUndefined()
  })

  it('a blocked verdict (Person 2 marks it blocked) also gets no review', () => {
    const blocked = variant(n.retestP1, {}, { status: 'blocked', blocked_reason: 'preview_unreachable' })
    const { state } = replay(fresh(), [n.issue, n.claimA1, n.previewP0, n.retestP0, n.claimA2, n.previewP1, blocked])
    expect(state.review).toBeUndefined()
    expect(caseStatus(state)).toBe('blocked')
    expect(state.attempts).toHaveLength(2) // a blocked preview stays open, no new attempt
  })
})

describe('TEAM CHECK: out-of-order permutations reach the same final state', () => {
  const events = sampleEvents()
  const reference = replay(fresh(), events)
  const refEmitted = reference.results.flatMap((r) => emitted(r.effects)).map(canonical).sort()

  it('reversed order', () => {
    const { state } = replay(fresh(), [...events].reverse())
    expect(project(state)).toEqual(project(reference.state))
  })

  it('300 seeded random permutations', () => {
    const rand = rng(20261213)
    for (let i = 0; i < 300; i++) {
      const order = shuffle(events, rand)
      const run = replay(fresh(), order)
      const ids = order.map((e) => e.event_id).join(',')
      expect(project(run.state), ids).toEqual(project(reference.state))
      expect(run.state.quarantine, ids).toEqual([])
      const emittedHere = run.results.flatMap((r) => emitted(r.effects)).map(canonical).sort()
      expect(emittedHere, ids).toEqual(refEmitted)
    }
  })

  it('quarantines a retest that arrives before its preview and releases it with its effects', () => {
    const n = named()
    const r1 = replay(fresh(), [n.issue, n.claimA1])
    const q = reduce(r1.state, n.retestP0)
    expect(q.outcome).toBe('quarantined')
    expect(q.reason).toBe('waiting_for:preview.ready A1')
    const released = reduce(q.state, n.previewP0)
    expect(released.outcome).toBe('applied')
    expect(released.effects).toContainEqual({ type: 'start_attempt', attempt: 'A2', reason: 'control_failed', parentAttempt: 'A1' })
    expect(released.state.quarantine).toEqual([])
  })

  it('quarantines a decision until its retest exists', () => {
    const n = named()
    const { state, results } = replay(fresh(), [n.issue, n.claimA1, n.previewP0, n.retestP0, n.claimA2, n.previewP1, n.decision])
    expect(results[6].outcome).toBe('quarantined')
    expect(state.decision).toBeUndefined()
    const r = reduce(state, n.retestP1)
    expect(r.state.decision?.outcome).toBe('accepted')
    expect(emitted(r.effects).map((e) => e.kind)).toEqual(['review.requested', 'decision.validated'])
  })
})

describe('verdict ordering', () => {
  const n = named()
  const prefix = [n.issue, n.claimA1, n.previewP0, n.retestP0, n.claimA2, n.previewP1]
  const laterFail = variant(n.retestP1, { event_id: 'retest-p1-fail', run_id: 'R4', at: '2026-12-13T20:10:00Z' }, { status: 'fail', control_status: 'pass', reason: 'regressed' })

  it('a newer failure beats an older success (review invalidated, next attempt started)', () => {
    const { state, results } = replay(fresh(), [...prefix, n.retestP1, laterFail])
    expect(state.review).toBeUndefined()
    expect(results[7].effects).toEqual([{ type: 'start_attempt', attempt: 'A3', reason: 'main_failed', parentAttempt: 'A2' }])
    expect(state.current_attempt).toBe('A3')
  })

  it('an older success arriving after a newer failure is historical', () => {
    const { state, results } = replay(fresh(), [...prefix, laterFail, n.retestP1])
    expect(results[7]).toMatchObject({ reason: 'historical', effects: [] })
    expect(state.review).toBeUndefined()
    // Same case state; only `seen` differs, because in arrival order the pass briefly
    // emitted review.requested before the failure invalidated it.
    const inOrder = { ...project(replay(fresh(), [...prefix, n.retestP1, laterFail]).state), seen: [] }
    expect({ ...project(state), seen: [] }).toEqual(inOrder)
  })

  it('a retest naming the wrong revision for its attempt is rejected', () => {
    const { state } = replay(fresh(), prefix)
    const r = reduce(state, variant(n.retestP1, { event_id: 'wrong-rev' }, { preview_revision: 'P0' }))
    expect(r).toMatchObject({ outcome: 'rejected', reason: 'revision_mismatch' })
  })

  it(`escalates instead of starting attempt ${MAX_ATTEMPTS + 1}`, () => {
    const claimA3 = variant(n.claimA2, { event_id: 'claim-a3', at: '2026-12-13T20:11:00Z' }, { attempt: 'A3' })
    const previewP2 = variant(n.previewP1, { event_id: 'preview-p2', at: '2026-12-13T20:12:00Z' }, { attempt: 'A3', preview_revision: 'P2' })
    const failP2 = variant(n.retestP0, { event_id: 'retest-p2', at: '2026-12-13T20:13:00Z' }, { attempt: 'A3', preview_revision: 'P2', target_revision: 'P2' })
    const { state, results } = replay(fresh(), [...prefix, laterFail, claimA3, previewP2, failP2])
    expect(emitted(results.at(-1)!.effects)[0]).toMatchObject({ kind: 'repair.escalated', event_id: 'p3:LUMA-01:A3:repair.escalated', data: { reason_code: 'max_attempts' } })
    expect(caseStatus(state)).toBe('escalated')
  })
})

describe('preview lifecycle', () => {
  const n = named()
  const verified = [n.issue, n.claimA1, n.previewP0, n.retestP0, n.claimA2, n.previewP1, n.retestP1]
  const retire = (reason: string): ParityEvent => ({
    version: '1.1',
    event_id: `p3:LUMA-01:A2:preview.retired`,
    case_id: CASE,
    run_id: 'R1',
    kind: 'preview.retired',
    owner: 3,
    at: '2026-12-13T20:08:30Z',
    data: { thread_ref: 'sample:board:01', attempt: 'A2', preview_revision: 'P1', reason },
  })

  it('retiring the verified preview invalidates the review; a later decision is rejected', () => {
    const { state } = replay(fresh(), [...verified, retire('undo_rehearsal')])
    expect(state.review).toBeUndefined()
    expect(reduce(state, n.decision)).toMatchObject({ outcome: 'rejected', reason: 'preview_retired' })
  })

  it('an expired preview starts a new attempt', () => {
    const { state, results } = replay(fresh(), [...verified, retire('preview_expired')])
    expect(results.at(-1)!.effects).toEqual([{ type: 'start_attempt', attempt: 'A3', reason: 'preview_expired', parentAttempt: 'A2' }])
    expect(state.current_attempt).toBe('A3')
  })

  it('a second preview.ready for the same attempt is rejected (emit once)', () => {
    const { state } = replay(fresh(), verified)
    const r = reduce(state, variant(n.previewP1, { event_id: 'preview-again' }, { isolated_target: 'other' }))
    expect(r).toMatchObject({ outcome: 'rejected', reason: 'preview_already_ready' })
  })

  it('reject decision retires the preview', () => {
    const { state } = replay(fresh(), verified)
    const r = reduce(state, variant(n.decision, { event_id: 'decision-reject' }, { decision: 'reject', reason: 'wrong copy' }))
    expect(r.outcome).toBe('applied')
    expect(r.effects).toContainEqual({ type: 'retire_preview', previewRevision: 'P1', reason: 'decision_reject' })
    expect(r.state.review).toBeUndefined()
  })

  it('a scope-gate rejection starts the next attempt', () => {
    const rej: ParityEvent = {
      version: '1.1',
      event_id: 'p3:LUMA-01:A1:repair.rejected',
      case_id: CASE,
      run_id: 'R1',
      kind: 'repair.rejected',
      owner: 3,
      at: '2026-12-13T20:03:30Z',
      data: { thread_ref: 'sample:board:01', attempt: 'A1', reason: 'scope_gate', violations: [{ code: 'LITERAL_AMOUNT', message: 'Hardcodes 3199.' }] },
    }
    const { state, results } = replay(fresh(), [n.issue, n.claimA1, rej])
    expect(results[2].effects).toEqual([{ type: 'start_attempt', attempt: 'A2', reason: 'scope_rejected', parentAttempt: 'A1' }])
    expect(state.current_attempt).toBe('A2')
  })

  it.each([
    ['no_pr', 'no_pr'],
    ['deployment_failed', 'deployment_failed'],
    ['deployment_timeout', 'deployment_timeout'],
    ['preflight_failed', 'preflight_failed'],
    ['no_patch', 'no_patch'],
    ['scope_gate', 'scope_rejected'],
    ['  ', 'scope_rejected'],
  ])('repair.rejected reason %j starts the next attempt with reason %j', (reason, expected) => {
    const rej: ParityEvent = {
      version: '1.1',
      event_id: 'p3:LUMA-01:A1:repair.rejected',
      case_id: CASE,
      run_id: 'R1',
      kind: 'repair.rejected',
      owner: 3,
      at: '2026-12-13T20:03:30Z',
      data: { thread_ref: 'sample:board:01', attempt: 'A1', reason, violations: [] },
    }
    const { state, results } = replay(fresh(), [n.issue, n.claimA1, rej])
    expect(results[2]).toMatchObject({ outcome: 'applied', reason: expected })
    expect(results[2].effects).toEqual([{ type: 'start_attempt', attempt: 'A2', reason: expected, parentAttempt: 'A1' }])
    expect(findAttempt(state, 'A2')?.reason).toBe(expected)
  })
})

describe('retest binds to the tested revision', () => {
  const n = named()
  const prefix = [n.issue, n.claimA1, n.previewP0, n.retestP0, n.claimA2, n.previewP1]

  it('a pass that tested another target revision is rejected and requests no review', () => {
    const { state } = replay(fresh(), prefix)
    const r = reduce(state, variant(n.retestP1, { event_id: 'tested-b1' }, { target_revision: 'B1' }))
    expect(r).toMatchObject({ outcome: 'rejected', reason: 'tested_revision_mismatch', effects: [] })
    expect(r.state.review).toBeUndefined()
  })

  it('a pass whose preview reported another revision is rejected', () => {
    const { state } = replay(fresh(), prefix)
    expect(reduce(state, variant(n.retestP1, { event_id: 'obs-p0' }, { observed_revision: 'P0' })).reason).toBe('tested_revision_mismatch')
    expect(reduce(state, variant(n.retestP1, { event_id: 'obs-p1' }, { observed_revision: 'P1' })).outcome).toBe('applied')
  })

  it('a blocked verdict for a wrong-revision preview is kept (case shows blocked)', () => {
    const { state } = replay(fresh(), prefix)
    const r = reduce(state, variant(n.retestP1, { event_id: 'blocked-rev' }, { status: 'blocked', observed_revision: 'B1', blocked_reason: 'revision_mismatch' }))
    expect(r.outcome).toBe('applied')
    expect(caseStatus(r.state)).toBe('blocked')
  })
})

describe('a decision is judged once (stored verdict survives rebuild)', () => {
  const n = named()
  const expiring = variant(n.previewP1, {}, { expires_at: '2026-12-14T20:07:00Z' })
  const seq = [n.runRequested, n.runChecked, n.issue, n.claimA1, n.previewP0, n.retestP0, n.claimA2, expiring, n.retestP1]

  it('rejected live as preview_expired (wall clock) stays rejected when rebuilt from the log', () => {
    const live = reduce(replay(fresh(), seq).state, n.decision, { now: '2026-12-15T00:00:00Z' })
    expect(live).toMatchObject({ outcome: 'rejected', reason: 'preview_expired' })
    // Rebuild from the stored log (inputs + emitted events), without a wall clock.
    const rebuilt = replay(fresh(), live.state.log).state
    expect(rebuilt.decision).toBeUndefined()
    expect(rebuilt.decisions.at(-1)).toMatchObject({ outcome: 'rejected', reason_code: 'preview_expired' })
  })

  it('the stored verdict is honored even when it is replayed before the decision', () => {
    const live = reduce(replay(fresh(), seq).state, n.decision, { now: '2026-12-15T00:00:00Z' })
    const validated = live.state.log.find((e) => e.kind === 'decision.validated')!
    const rebuilt = replay(fresh(), [...seq, validated, n.decision]).state
    expect(rebuilt.decision).toBeUndefined()
    expect(rebuilt.decisions.at(-1)?.reason_code).toBe('preview_expired')
  })

  it('an accepted decision rebuilds as accepted', () => {
    const live = reduce(replay(fresh(), seq).state, n.decision, { now: '2026-12-13T20:09:05Z' })
    expect(live.outcome).toBe('applied')
    const rebuilt = replay(fresh(), live.state.log)
    expect(rebuilt.state.decision?.outcome).toBe('accepted')
    expect(rebuilt.results.some((r) => r.reason === 'stored_verdict')).toBe(false)
  })

  it('another writer reusing a non-decision P3 id is still an event_id_conflict', () => {
    const { state } = replay(fresh(), [...seq])
    const review = state.log.find((e) => e.kind === 'review.requested')!
    const forged = { ...review, data: { ...review.data, preview_revision: 'P0' } } as ParityEvent
    expect(reduce(state, forged)).toMatchObject({ outcome: 'rejected', reason: 'event_id_conflict' })
  })
})

describe('issue handling', () => {
  const n = named()
  it('rejects events for another case', () => {
    expect(reduce(initialState('OTHER'), n.issue)).toMatchObject({ outcome: 'rejected', reason: 'case_mismatch' })
  })

  it('quarantines a claim that arrives before its issue', () => {
    const r = reduce(fresh(), n.claimA1)
    expect(r.outcome).toBe('quarantined')
    const r2 = reduce(r.state, n.issue)
    expect(r2.state.attempts[0]).toMatchObject({ attempt: 'A1', status: 'claimed' })
  })

  it('a new source revision binds a new attempt and retires the pending preview', () => {
    const { state } = replay(fresh(), [n.issue, n.claimA1, n.previewP0])
    const moved = reduce(state, variant(n.issue, { event_id: 'issue-b2', at: '2026-12-13T20:04:30Z' }, { source_revision: 'B2' }))
    expect(moved.outcome).toBe('applied')
    expect(moved.effects).toEqual([
      { type: 'retire_preview', previewRevision: 'P0', reason: 'source_changed' },
      { type: 'start_attempt', attempt: 'A2', reason: 'source_changed', parentAttempt: 'A1' },
    ])
    // the late P0 result is now historical
    expect(reduce(moved.state, n.retestP0)).toMatchObject({ outcome: 'applied', reason: 'historical' })
  })
})
