import { describe, expect, test } from 'vitest'

import { LUMA_01_CASE_ID, inOrder } from '@/fixtures/luma-01'
import { emptyCase, reduceAll } from '@/lib/case/reducer'

import { checkTimeline } from './selectors'
import {
  beforeAfter,
  checkEvent,
  cohortQuotes,
  currentGap,
  formatAt,
  openIssues,
  quoteRows,
} from './views'

const play = (...numbers: number[]) => reduceAll(emptyCase(LUMA_01_CASE_ID), inOrder(...numbers))
const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

describe('quoteRows', () => {
  test('aligns website and agent and flags the lines that differ', () => {
    const state = play(...ALL)
    const [b1] = checkTimeline(state)
    const rows = quoteRows(cohortQuotes(checkEvent(state, b1!.event_id), 'new'))

    expect(rows.map((r) => [r.key, r.website, r.agent, r.differs])).toEqual([
      ['base_cents', 3999, 3999, false],
      ['discount_cents', 800, 0, true],
      ['line_cents', 3199, 3999, true],
      ['shipping_cents', 0, 0, false],
      ['next_action', 'review_cart', 'review_cart', false],
    ])
  })

  test('never flags a difference when a path was not observed', () => {
    expect(quoteRows({}).every((r) => !r.differs)).toBe(true)
  })
})

describe('currentGap', () => {
  test('is the agent gap on the baseline, then none once the fix passes', () => {
    expect(currentGap(play(1, 2))).toEqual({
      kind: 'gap',
      cents: 800,
      cohort: 'new',
      path: 'agent',
      revision: 'B1',
    })
    expect(currentGap(play(...ALL))).toEqual({ kind: 'none', revision: 'P1' })
    expect(currentGap(play(1))).toEqual({ kind: 'unknown' })
  })
})

describe('openIssues', () => {
  test('counts the Board task until a fix is approved for release review', () => {
    expect(openIssues(play(1, 2))).toBe(0)
    expect(openIssues(play(1, 2, 3, 4, 5, 6, 7, 8, 9))).toBe(1)
    expect(openIssues(play(...ALL))).toBe(0)
  })
})

describe('beforeAfter', () => {
  test('pairs the baseline with the newest retest', () => {
    const { before, after } = beforeAfter(play(...ALL))
    expect([before?.revision, after?.revision]).toEqual(['B1', 'P1'])
    expect(beforeAfter(play(1, 2)).after).toBeUndefined()
  })
})

test('formatAt is the same everywhere: UTC', () => {
  expect(formatAt('2026-12-13T20:05:00Z')).toBe('Dec 13, 20:05 UTC')
})
