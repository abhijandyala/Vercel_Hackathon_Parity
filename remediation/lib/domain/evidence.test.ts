import { describe, expect, it } from 'vitest'
import { isEvidenceComplete, missingEvidence } from './evidence'
import { named, variant } from './test-helpers'

const n = named()

describe('isEvidenceComplete', () => {
  it('sample P1 retest is complete', () => {
    expect(isEvidenceComplete(n.retestP1.data)).toBe(true)
  })

  it('missing agent path or refs is incomplete', () => {
    const e = variant(n.retestP1, {})
    delete e.data.observed.new.agent_tool
    expect(isEvidenceComplete(e.data)).toBe(false)
    const refs = variant(n.retestP1, {})
    refs.data.observed.returning.evidence_refs = ['sample:P1:returning:browser']
    expect(missingEvidence(refs.data)).toEqual(['returning: 1 evidence refs for 2 paths'])
  })

  it('coverage must be complete with nothing blocked', () => {
    expect(isEvidenceComplete(variant(n.retestP1, {}, { coverage: { ...n.retestP1.data.coverage, completed: 1 } }).data)).toBe(false)
    expect(isEvidenceComplete(variant(n.retestP1, {}, { coverage: { ...n.retestP1.data.coverage, blocked: 1 } }).data)).toBe(false)
  })

  it('a missing cohort is incomplete', () => {
    const e = variant(n.retestP1, {})
    delete (e.data.observed as Record<string, unknown>).returning
    expect(missingEvidence(e.data)).toContain('returning: not observed')
  })
})
