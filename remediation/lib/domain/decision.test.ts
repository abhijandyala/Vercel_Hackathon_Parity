import { describe, expect, it } from 'vitest'
import { validateDecision } from './decision'
import { replay } from './reducer'
import { initialState } from './state'
import { named, variant } from './test-helpers'

const n = named()
const verified = replay(initialState('LUMA-01'), [n.issue, n.claimA1, n.previewP0, n.retestP0, n.claimA2, n.previewP1, n.retestP1]).state
const NOW = '2026-12-13T20:09:00Z'

describe('validateDecision (checks in order)', () => {
  it('accepts the sample decision for the verified current revision', () => {
    expect(validateDecision(verified, n.decision, NOW)).toEqual({ outcome: 'accepted' })
  })

  it('bad_decision for an unknown decision value', () => {
    const d = variant(n.decision, {}, { decision: 'ship_it' })
    expect(validateDecision(verified, d, NOW)).toEqual({ outcome: 'rejected', reason_code: 'bad_decision' })
  })

  it('revision_mismatch when the attempt/revision pair does not exist', () => {
    expect(validateDecision(verified, variant(n.decision, {}, { preview_revision: 'P0' }), NOW).reason_code).toBe('revision_mismatch')
    expect(validateDecision(verified, variant(n.decision, {}, { attempt: 'A9', preview_revision: 'P8' }), NOW).reason_code).toBe('revision_mismatch')
  })

  it('revision_not_current for the discarded P0', () => {
    expect(validateDecision(verified, variant(n.decision, {}, { attempt: 'A1', preview_revision: 'P0' }), NOW).reason_code).toBe('revision_not_current')
  })

  it('preview_retired and preview_expired', () => {
    const retired = structuredClone(verified)
    retired.attempts[1].preview!.retired = { at: NOW, reason: 'undo_rehearsal' }
    expect(validateDecision(retired, n.decision, NOW).reason_code).toBe('preview_retired')

    const expiring = structuredClone(verified)
    expiring.attempts[1].preview!.expires_at = '2026-12-13T20:08:30Z'
    expect(validateDecision(expiring, n.decision, NOW).reason_code).toBe('preview_expired')
    expect(validateDecision(expiring, n.decision, '2026-12-13T20:08:10Z').outcome).toBe('accepted')
  })

  it('not_verified when there is no passing retest, or the decision predates it', () => {
    const unverified = replay(initialState('LUMA-01'), [n.issue, n.claimA1, n.previewP0, n.retestP0, n.claimA2, n.previewP1]).state
    expect(validateDecision(unverified, n.decision, NOW).reason_code).toBe('not_verified')
    const early = variant(n.decision, { at: '2026-12-13T20:07:30Z' })
    expect(validateDecision(verified, early, NOW).reason_code).toBe('not_verified')
    const otherRun = variant(n.decision, {}, { retest_run_id: 'R9' })
    expect(validateDecision(verified, otherRun, NOW).reason_code).toBe('not_verified')
  })

  it('verification_incomplete when the pass lacks evidence', () => {
    const s = structuredClone(verified)
    s.attempts[1].verdict!.complete = false
    expect(validateDecision(s, n.decision, NOW).reason_code).toBe('verification_incomplete')
  })

  it('already_decided once the case has an accepted final decision', () => {
    const decided = structuredClone(verified)
    decided.decision = { event_id: 'd-reject', at: NOW, attempt: 'A2', preview_revision: 'P1', decision: 'reject', outcome: 'accepted' }
    expect(validateDecision(decided, variant(n.decision, { at: '2026-12-13T20:10:00Z' }), NOW).reason_code).toBe('already_decided')
  })

  it('production_changed must be false', () => {
    expect(validateDecision(verified, variant(n.decision, {}, { production_changed: true }), NOW).reason_code).toBe('production_changed')
  })
})
