import { describe, expect, test } from 'vitest'

import { LUMA_01_CASE_ID, inOrder, sampleEvent } from '@/fixtures/luma-01'
import { emptyCase, reduceAll } from '@/lib/case/reducer'

import {
  activity,
  checkTimeline,
  cohorts,
  coverage,
  currentRevision,
  headline,
  quoteGap,
  verifiedRepairs,
} from './selectors'

const play = (events: readonly unknown[]) => reduceAll(emptyCase(LUMA_01_CASE_ID), events)
const ALL = inOrder(1, 2, 3, 4, 5, 6, 7, 8, 9, 10)

describe('checkTimeline', () => {
  test('lists the baseline and both retests in time order, whatever the arrival order', () => {
    const forward = checkTimeline(play(ALL))
    const shuffled = checkTimeline(play(inOrder(1, 2, 3, 7, 4, 8, 5, 9, 6, 10)))

    expect(forward.map((p) => [p.kind, p.revision, p.status])).toEqual([
      ['baseline', 'B1', 'fail'],
      ['retest', 'P0', 'fail'],
      ['retest', 'P1', 'pass'],
    ])
    expect(shuffled).toEqual(forward)
  })

  test('carries each cohort as sent: expected, website and agent cents', () => {
    const [b1, p0, p1] = checkTimeline(play(ALL))

    expect(b1.cohorts.new).toEqual({ expected_cents: 3199, browser_cents: 3199, agent_cents: 3999 })
    expect(p0.control_status).toBe('fail')
    expect(p1.cohorts.new.agent_cents).toBe(3199)
    expect(p1.cohorts.returning.agent_cents).toBe(3999)
  })

  test('marks a check under other rules as historical', () => {
    const rerun = sampleEvent(1)
    rerun.event_id = 'rerun-01'
    rerun.run_id = 'R9'
    rerun.at = '2026-12-13T21:00:00Z'
    ;(rerun.data as Record<string, unknown>).snapshot = 'HOLIDAY-2'

    expect(checkTimeline(play([...ALL, rerun])).every((p) => p.isHistorical)).toBe(true)
  })
})

describe('quoteGap', () => {
  test('is the agent quote minus the expected price, in cents', () => {
    const [b1, , p1] = checkTimeline(play(ALL))

    expect(quoteGap(b1, 'new', 'agent')).toBe(800)
    expect(quoteGap(b1, 'new', 'browser')).toBe(0)
    expect(quoteGap(p1, 'new', 'agent')).toBe(0)
  })

  test('has no gap for a blocked check or a missing path', () => {
    const [b1] = checkTimeline(play(ALL))

    expect(quoteGap({ ...b1, status: 'blocked' }, 'new', 'agent')).toBeUndefined()
    expect(quoteGap(b1, 'nobody', 'agent')).toBeUndefined()
  })
})

describe('coverage', () => {
  test('reports the newest current check with its denominator', () => {
    expect(coverage(play(inOrder(1, 2)))).toMatchObject({ planned: 2, passed: 1, failed: 1 })
    expect(coverage(play(ALL))).toMatchObject({ planned: 2, passed: 2, failed: 0, notRun: 0 })
  })

  test('is absent before any check', () => {
    expect(coverage(play(inOrder(1)))).toBeUndefined()
  })
})

describe('headline', () => {
  test('starts empty, then flags the $8 agent gap', () => {
    expect(headline(play([])).tone).toBe('empty')

    const found = headline(play(inOrder(1, 2)))
    expect(found.tone).toBe('attention')
    expect(found.rest).toContain('$8.00 higher')
    expect(found.rest).toContain('new customers')
  })

  test('follows the repair to an independent pass, then the decision', () => {
    expect(headline(play(inOrder(1, 2, 3, 4, 5, 6))).tone).toBe('repairing')
    expect(headline(play(inOrder(1, 2, 3, 4, 5, 6, 7, 8, 9))).tone).toBe('verified')
    expect(headline(play(ALL))).toMatchObject({
      tone: 'decided',
      lead: 'Fix P1 is approved for release review.',
    })
  })
})

test('activity is newest first, in plain words, with each owner', () => {
  const items = activity(play(ALL))

  expect(items).toHaveLength(10)
  expect(items[0]).toMatchObject({ kind: 'decision.recorded', owner: 1 })
  expect(items.at(-1)?.text).toBe('Check requested on B1 for new and returning customers')
})

test('cohorts, current revision and verified repairs', () => {
  const state = play(ALL)

  expect(cohorts(state)).toEqual(['new', 'returning'])
  expect(currentRevision(state)).toBe('P1')
  expect(verifiedRepairs(state)).toBe(1)
  expect(verifiedRepairs(play(inOrder(1, 2, 3, 4, 5, 6)))).toBe(0)
})
