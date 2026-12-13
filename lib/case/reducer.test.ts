import { describe, expect, test } from 'vitest'

import { EDGE_CASES, type EdgeCase } from '@/fixtures/edge-cases'
import { LUMA_01_CASE_ID, LUMA_01_EVENTS, inOrder } from '@/fixtures/luma-01'

import { emptyCase, reduceAll, reduceCase, type CaseState } from './reducer'
import {
  approval,
  attempts,
  baseline,
  currentAttempt,
  currentPreview,
  decisions,
  issue,
  responsibility,
  runById,
} from './selectors'

const play = (events: readonly unknown[]) => reduceAll(emptyCase(LUMA_01_CASE_ID), events)

/** Everything a screen can see, as plain data, to compare two states. */
function view(state: CaseState) {
  const d = decisions(state)

  return {
    baseline: baseline(state)?.check?.event_id,
    baselineHistorical: baseline(state)?.isHistorical,
    issue: issue(state)?.event_id,
    attempts: attempts(state).map((a) => [
      a.attempt,
      a.preview?.data.preview_revision,
      a.stage,
      a.retest?.event_id,
    ]),
    current: currentPreview(state)?.data.preview_revision ?? null,
    approval: approval(state),
    standing: d.standing?.event_id,
    refused: d.refused.map((r) => r.event.event_id),
    historical: d.historical.map((h) => h.event_id),
    responsibility: responsibility(state),
    quarantined: state.quarantine.map((e) => e.event_id).sort(),
  }
}

function check(edge: EdgeCase) {
  const state = play(edge.events)
  const x = edge.expected
  const all = attempts(state)
  const retestStatus = Object.fromEntries(
    all
      .filter((a) => a.preview)
      .map((a) => [a.preview!.data.preview_revision, a.retest?.data.status ?? null]),
  )
  const a = approval(state)
  const d = decisions(state)

  expect(currentPreview(state)?.data.preview_revision ?? null).toBe(x.currentPreview)
  expect(retestStatus).toEqual(x.retestStatus)
  expect(a.canApprove).toBe(x.canApprove)
  if (x.blockedReasonIncludes) {
    expect(a.canApprove ? '' : a.reason).toContain(x.blockedReasonIncludes)
  }
  expect(
    d.standing
      ? { preview: d.standing.data.preview_revision, decision: d.standing.data.decision }
      : null,
  ).toEqual(x.decision)
  expect(d.refused.map((r) => r.event.data.preview_revision)).toEqual(x.refusedDecisions)
  expect(d.historical.map((h) => h.data.preview_revision)).toEqual(x.historicalDecisions ?? [])
  expect(state.rejected.map((r) => ({ event_id: r.event_id, reason: r.reason }))).toEqual(
    x.rejected,
  )
  expect(state.quarantine).toHaveLength(x.quarantined)
  expect({
    issues: state.events.filter((e) => e.kind === 'issue.opened').length,
    claims: state.events.filter((e) => e.kind === 'repair.claimed').length,
    previews: state.events.filter((e) => e.kind === 'preview.ready').length,
  }).toEqual(x.counts)
}

describe('case store: every edge case reaches its expected state', () => {
  for (const edge of EDGE_CASES) {
    test(`${edge.name}: ${edge.description}`, () => check(edge))
  }
})

describe('case store rules', () => {
  test('the main story ends with P1 verified and approved for release review only', () => {
    const state = play(LUMA_01_EVENTS)
    const [a1, a2] = attempts(state)

    expect(baseline(state)?.check?.data.status).toBe('fail')
    expect(baseline(state)?.check?.data.reason).toBe('missing_promotion')
    expect(a1).toMatchObject({ attempt: 'A1', stage: 'retest_failed' })
    expect(a1?.retest?.data.reason).toBe('overbroad_promotion')
    expect(a2).toMatchObject({ attempt: 'A2', stage: 'verified' })
    expect(decisions(state).standing?.data).toMatchObject({
      decision: 'approve_for_release_review',
      production_changed: false,
    })
    expect(responsibility(state)).toEqual({
      thread_ref: 'sample:board:01',
      claimant: 'sample:operator',
      latest: { kind: 'retest.checked', at: '2026-12-13T20:08:00Z' },
    })
  })

  test('a duplicate event_id returns the very same state', () => {
    const once = play(LUMA_01_EVENTS)
    expect(reduceCase(once, LUMA_01_EVENTS[3])).toBe(once)
  })

  test('replaying the messages in any order gives the same view', () => {
    const expected = view(play(LUMA_01_EVENTS))
    let seed = 7
    const random = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31

    for (let round = 0; round < 50; round += 1) {
      const shuffled = [...LUMA_01_EVENTS].sort(() => random() - 0.5)
      expect(view(play(shuffled)), `order: ${shuffled.map((e) => e.event_id).join(',')}`).toEqual(
        expected,
      )
    }
  })

  test('a message for another case is rejected', () => {
    const state = play([{ ...LUMA_01_EVENTS[0], case_id: 'OTHER-01' }])
    expect(state.rejected).toEqual([
      { reason: 'other_case', event_id: 'sample-event-01', detail: 'OTHER-01' },
    ])
    expect(state.events).toHaveLength(0)
  })

  test('an older success never replaces a newer failure', () => {
    const fail = inOrder(1, 2, 3, 4, 5, 6)
    const oldPass = structuredClone(inOrder(9)[0]!) as Record<string, unknown> & {
      data: Record<string, unknown>
    }
    oldPass.event_id = 'old-pass'
    oldPass.at = '2026-12-13T20:04:30Z'
    oldPass.data.preview_revision = 'P0'
    oldPass.data.attempt = 'A1'
    oldPass.data.target_revision = 'P0'

    const state = play([...fail, oldPass])
    expect(currentAttempt(state)?.retest?.event_id).toBe('sample-event-06')
    expect(currentAttempt(state)?.stage).toBe('retest_failed')
  })

  test('a run can be recovered by its id', () => {
    const state = play(LUMA_01_EVENTS)
    expect(runById(state, 'R3').map((e) => e.kind)).toEqual(['retest.checked', 'decision.recorded'])
  })
})
