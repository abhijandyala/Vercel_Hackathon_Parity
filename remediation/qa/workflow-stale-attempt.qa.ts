/**
 * QA: repairCase with the Workflow runtime and every step mocked. While A1 waits for its PR,
 * a newer source revision lands and the reducer makes A2 current (PRD p10: "A newer commit lands
 * while a result is pending → mark the old result historical, bind a new attempt to the new
 * source"). A1 must not go on to publish preview.ready to the Board and Person 2.
 */
import { describe, expect, it, vi } from 'vitest'
import type { EventOf } from '@/lib/domain/contract'
import { named } from '@/lib/domain/test-helpers'

const h = vi.hoisted(() => ({ current: 'A1', calls: [] as string[] }))

vi.mock('workflow', () => ({
  sleep: vi.fn(async () => undefined),
  createHook: vi.fn(() => ({
    getConflict: async () => null,
    then: () => new Promise(() => {}), // no payload ever arrives
    dispose: () => undefined,
  })),
}))

const attemptView = (attempt: string, index: number) => ({
  attempt,
  index,
  preview_revision: `P${index - 1}`,
  status: 'requested',
  reason: index === 1 ? 'initial' : 'source_changed',
  source_revision: index === 1 ? 'B1' : 'B2',
})

vi.mock('@/workflows/repair-steps', () => ({
  loadConfig: async () => ({ seedP0: false, maxFactoryAttempts: 2 }),
  claimStep: async () => ({ held: true }),
  renewStep: async () => ({ held: true }),
  productionIdStep: async () => 'dpl_prod',
  settleTaskStep: async () => 'ok',
  setRevisionEnvStep: async () => undefined,
  snapshotStep: async () => {
    const attempts = h.current === 'A1' ? [attemptView('A1', 1)] : [{ ...attemptView('A1', 1), status: 'claimed' }, attemptView('A2', 2)]
    return {
      source_revision: h.current === 'A1' ? 'B1' : 'B2',
      current: attempts.find((a) => a.attempt === h.current),
      attempts,
      escalated: false,
      decisions: [],
    }
  },
  emitStep: async (_issue: unknown, attempt: string, kind: string) => {
    h.calls.push(`${kind}:${attempt}`)
    return { event_id: `p3:LUMA-01:${attempt}:${kind}`, outcome: 'applied' }
  },
  escalateStep: async (_issue: unknown, attempt: string, reason: string) => {
    h.calls.push(`escalate:${attempt}:${reason}`)
    return { event_id: 'x', outcome: 'applied' }
  },
  triggerFactoryStep: async (_issue: unknown, a: { attempt: string }) => {
    h.calls.push(`factory:${a.attempt}`)
    return { status: 200, nonce: 'n' }
  },
  pollPrStep: async (branch: string) => {
    if (branch.endsWith('/A1')) {
      h.current = 'A2' // issue.opened with source B2 was reduced while A1's Droid was working
      return {
        pr: { number: 1, headSha: 'b'.repeat(40), htmlUrl: 'https://github.com/o/r/pull/1', title: 't', report: null },
        claim: { held: true },
      }
    }
    return { pr: null, claim: { held: false } } // end the run on A2
  },
  gateStep: async () => ({ status: 'pass', violations: [], diffPath: 'd', prPath: 'p', diffUrl: 'u', diffText: '', files: [] }),
  deploymentStep: async () => ({ deployment: { id: 'dpl_1', url: 'https://x.vercel.app', readyState: 'READY' }, claim: { held: true } }),
  preflightStep: async () => ({
    ok: true,
    productionChanged: false,
    problems: [],
    revisions: { index: 'P0', new: 'P0', returning: 'P0' },
    quotes: {},
    productionBefore: 'dpl_prod',
    productionAfter: 'dpl_prod',
    checkedAt: '2026-12-13T20:05:00.000Z',
  }),
}))

import { repairCase } from '@/workflows/repair'

describe('QA workflow: stale attempt after a source change', () => {
  it('does not publish preview.ready for an attempt that is no longer current', async () => {
    const issue = named().issue as EventOf<'issue.opened'>
    const result = await repairCase(issue)
    expect(h.calls).toContain('factory:A1')
    expect(h.calls).toContain('factory:A2')
    expect(result.status).toBe('stopped')
    expect(h.calls.join(" | ")).not.toContain("preview.ready:A1")
  })
})
