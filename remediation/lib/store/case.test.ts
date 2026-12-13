import { describe, expect, it } from 'vitest'
import luma from '@/fixtures/luma-01.json'
import { parseEvent, type ParityEvent } from '@/lib/domain/contract'
import { reduce } from '@/lib/domain/reducer'
import { initialState } from '@/lib/domain/state'
import { applyEffects, isBoardRef, loadState } from './case'
import { eventStore } from './events'

// No Blob credentials and sample thread refs: the in-memory store, no Board, no forward.
const events = (luma.events as unknown[]).map((raw) => {
  const r = parseEvent(raw)
  if (!r.ok) throw new Error(`fixture does not parse: ${r.reason}`)
  return r.event
})

describe('case effects over the LUMA-01 fixture', () => {
  it('sample thread refs are not Board tasks', () => {
    expect(isBoardRef('sample:board:01')).toBe(false)
    expect(isBoardRef('812')).toBe(true)
  })

  it('the full fixture replays through the stored log: emitted events are appended and the decision lands', async () => {
    let state = initialState('LUMA-01')
    for (const e of events) {
      await eventStore().append(e)
      const r = reduce(state, e)
      state = r.state
      expect(await applyEffects(r.effects, state)).toEqual([])
    }
    const kinds = (await eventStore().list('LUMA-01')).map((e: ParityEvent) => e.kind)
    expect(kinds).toContain('review.requested')
    expect(kinds).toContain('decision.validated')
    const rebuilt = await loadState('LUMA-01')
    expect(rebuilt.decision?.decision).toBe(state.decision?.decision)
    expect(rebuilt.current_attempt).toBe(state.current_attempt)
  })

  it('retire_preview records preview.retired for the attempt that owns the revision', async () => {
    const state = await loadState('LUMA-01')
    const problems = await applyEffects([{ type: 'retire_preview', previewRevision: 'P1', reason: 'test_retire' }], state)
    expect(problems).toEqual([])
    const retired = (await eventStore().list('LUMA-01')).find((e) => e.kind === 'preview.retired')
    expect(retired).toMatchObject({ event_id: 'p3:LUMA-01:A2:preview.retired', owner: 3, data: { attempt: 'A2', preview_revision: 'P1', reason: 'test_retire' } })
  })
})
