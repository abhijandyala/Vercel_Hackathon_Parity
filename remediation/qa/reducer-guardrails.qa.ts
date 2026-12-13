/**
 * QA: PRD page 5/9/10 rules against the pure reducer and the inbox's rebuild path.
 * Tests describe the required behavior; a failure is a bug report.
 */
import { describe, expect, it } from 'vitest'
import { parseEvent, type ParityEvent } from '@/lib/domain/contract'
import { reduce, replay, type Effect } from '@/lib/domain/reducer'
import { initialState } from '@/lib/domain/state'
import { named, variant } from '@/lib/domain/test-helpers'
import { memoryStore } from '@/lib/store/blobio'
import { createEventStore } from '@/lib/store/events'
import { ingest, rebuild, type InboxDeps } from '@/lib/store/inbox'

function upTo(last: 'previewP1' | 'retestP1') {
  const n = named()
  const seq: ParityEvent[] = [n.runRequested, n.runChecked, n.issue, n.claimA1, n.previewP0, n.retestP0, n.claimA2, n.previewP1]
  if (last === 'retestP1') seq.push(n.retestP1)
  return { n, state: replay(initialState('LUMA-01'), seq).state }
}

describe('QA decisions (PRD p9 "Reject or request changes": invalidate pending approvals)', () => {
  it('an approval after an accepted reject of the same revision is refused, even before preview.retired lands', () => {
    const { n, state } = upTo('retestP1')
    const reject = variant(n.decision, { event_id: 'qa:reject', at: '2026-12-13T20:09:00Z' }, { decision: 'reject' })
    const r1 = reduce(state, reject)
    expect(r1.state.decision?.decision).toBe('reject')
    const approve = variant(n.decision, { event_id: 'qa:approve', at: '2026-12-13T20:10:00Z' })
    const r2 = reduce(r1.state, approve)
    expect(r2.state.decisions.at(-1)?.outcome).toBe('rejected')
    expect(r2.state.decision?.decision).toBe('reject')
  })
})

describe('QA retest binding (PRD p9 step 4: same attempt AND revision)', () => {
  it('a pass whose target/observed revision is not the preview revision does not request review', () => {
    const { n, state } = upTo('previewP1')
    const stale = variant(n.retestP1, { event_id: 'qa:retest-tested-B1' }, { target_revision: 'B1', observed_revision: 'B1' })
    const r = reduce(state, stale)
    expect(r.effects.some((e: Effect) => e.type === 'emit' && e.event.kind === 'review.requested')).toBe(false)
    expect(r.state.review).toBeUndefined()
  })
})

describe('QA changed revision requires a fresh check (PRD p5, p10 "newer commit lands")', () => {
  it('after a new source revision, the decision for the old verified preview is rejected', () => {
    const { n, state } = upTo('retestP1')
    expect(state.review?.preview_revision).toBe('P1')
    const moved = variant(n.issue, { event_id: 'qa:issue-B2', at: '2026-12-13T20:08:30Z' }, { source_revision: 'B2' })
    const r1 = reduce(state, moved)
    expect(r1.outcome).toBe('applied')
    expect(r1.state.review).toBeUndefined()
    const r2 = reduce(r1.state, n.decision)
    expect(r2.state.decision).toBeUndefined()
    expect(r2.state.decisions.at(-1)?.reason_code).toBe('revision_not_current')
  })
})

describe('QA expiry is decided once (PRD p10 "reviewer approves after access expires")', () => {
  it('a decision rejected at ingest as preview_expired stays rejected when the case is rebuilt from the log', async () => {
    const n = named()
    const store = createEventStore(memoryStore())
    const previewP1 = variant(n.previewP1, {}, { expires_at: '2026-12-14T20:07:00Z' })
    for (const e of [n.runRequested, n.runChecked, n.issue, n.claimA1, n.previewP0, n.retestP0, n.claimA2, previewP1, n.retestP1]) {
      await store.append(e)
    }
    // Store the review.requested the live path would have appended.
    const pre = rebuild({ initialState, reduce }, 'LUMA-01', await store.list('LUMA-01'))
    for (const e of pre.log.filter((x) => x.owner === 3 && x.kind === 'review.requested')) await store.append(e)

    const deps: InboxDeps = {
      verify: () => true,
      parse: parseEvent,
      store,
      initialState,
      reduce,
      now: () => '2026-12-15T00:00:00.000Z', // wall clock: a day after expiry
      startRepair: async () => ({ runId: 'r', duplicate: false }),
      resume: async () => null,
      applyEffects: async (effects) => {
        for (const ef of effects) if (ef.type === 'emit') await store.append(ef.event)
        return []
      },
    }
    // Sarah's decision carries the time she clicked (before expiry) but arrives after it.
    const live = await ingest(deps, n.decision)
    expect(live.body.outcome).toBe('rejected')
    expect(live.body.reason).toBe('preview_expired')

    const rebuilt = rebuild(deps, 'LUMA-01', await store.list('LUMA-01'))
    expect(rebuilt.decision).toBeUndefined()
    expect(rebuilt.decisions.at(-1)?.reason_code).toBe('preview_expired')
  })
})
