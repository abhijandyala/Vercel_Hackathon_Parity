/**
 * repairCase step order with the Workflow runtime and every step mocked: a Factory attempt's
 * branch doesn't exist until the Droid pushes, so the revision env and the attempt's own
 * preview come after the PR is found; the preflight runs on that preview.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { EventOf } from '@/lib/domain/contract'
import { named } from '@/lib/domain/test-helpers'

const h = vi.hoisted(() => ({ calls: [] as string[], seedP0: false, statusPolls: 0 }))

vi.mock('workflow', () => ({
  sleep: vi.fn(async () => undefined),
  createHook: vi.fn(() => ({ getConflict: async () => null, then: () => new Promise(() => {}), dispose: () => undefined })),
}))

vi.mock('@/workflows/repair-steps', () => ({
  loadConfig: async () => ({ seedP0: h.seedP0, maxFactoryAttempts: 2 }),
  claimStep: async () => ({ held: true }),
  renewStep: async () => ({ held: true }),
  productionIdStep: async () => 'dpl_prod',
  settleTaskStep: async () => 'ok',
  closeOutStep: async () => {
    h.calls.push('closeout')
    return 'blocked'
  },
  snapshotStep: async () => {
    const a1 = { attempt: 'A1', index: 1, preview_revision: 'P0', status: 'requested', reason: 'initial', source_revision: 'B1' }
    return { source_revision: 'B1', current: a1, attempts: [a1], escalated: false, decisions: [] }
  },
  setRevisionEnvStep: async (branch: string, rev: string) => {
    h.calls.push(`env:${branch}:${rev}`)
  },
  emitStep: async (_i: unknown, attempt: string, kind: string) => {
    h.calls.push(`emit:${kind}:${attempt}`)
    return { event_id: `p3:LUMA-01:${attempt}:${kind}`, outcome: 'applied' }
  },
  escalateStep: async (_i: unknown, attempt: string, reason: string) => {
    h.calls.push(`escalate:${attempt}:${reason}`)
    return { event_id: 'x', outcome: 'applied' }
  },
  triggerFactoryStep: async (_i: unknown, a: { attempt: string }) => {
    h.calls.push(`factory:${a.attempt}`)
    return { status: 200, nonce: 'n' }
  },
  pollPrStep: async (branch: string) => {
    h.calls.push(`pr:${branch}`)
    return { pr: { number: 7, headSha: 'f'.repeat(40), htmlUrl: 'https://github.com/o/r/pull/7', title: 't', report: null }, claim: { held: true } }
  },
  gateStep: async () => ({ status: 'pass', violations: [], diffPath: 'd', prPath: 'p', diffUrl: 'u', diffText: '', files: [] }),
  buildPreviewStep: async (branch: string, sha: string, attempt: string, rev: string) => {
    h.calls.push(`build:${branch}:${sha.slice(0, 4)}:${attempt}:${rev}`)
    return { id: 'dpl_attempt', url: 'https://attempt.vercel.app', readyState: 'BUILDING', created: true }
  },
  deploymentStatusStep: async (id: string) => {
    h.calls.push(`status:${id}`)
    h.statusPolls++
    return { deployment: { id, url: 'https://attempt.vercel.app', readyState: h.statusPolls >= 2 ? 'READY' : 'BUILDING' }, claim: { held: true } }
  },
  preflightStep: async (url: string, rev: string) => {
    h.calls.push(`preflight:${url}:${rev}`)
    // End the run here: production "changed", so the workflow escalates and stops.
    return { ok: false, productionChanged: true, problems: [], revisions: {}, quotes: {}, productionBefore: 'a', productionAfter: 'b', checkedAt: '2026-12-13T20:05:00.000Z' }
  },
}))

import { repairCase } from '@/workflows/repair'

const issue = () => named().issue as EventOf<'issue.opened'>
const order = (...names: string[]) => names.map((n) => h.calls.findIndex((c) => c.startsWith(n)))

beforeEach(() => {
  h.calls = []
  h.statusPolls = 0
})

describe('repairCase: preview build order', () => {
  it('a Factory attempt sets the revision env only after the PR exists, then waits on its own preview', async () => {
    h.seedP0 = false
    const result = await repairCase(issue())
    expect(result.status).toBe('stopped')
    expect(h.calls.some((c) => c.startsWith('env:'))).toBe(false) // no env call before the branch exists
    const [factory, pr, build, status, preflight] = order('factory:A1', 'pr:', 'build:', 'status:', 'preflight:')
    expect(factory).toBeGreaterThanOrEqual(0)
    expect(factory).toBeLessThan(pr)
    expect(pr).toBeLessThan(build)
    expect(build).toBeLessThan(status)
    expect(status).toBeLessThan(preflight)
    expect(h.calls).toContain(`build:parity/LUMA-01/A1:ffff:A1:P0`)
    expect(h.calls.filter((c) => c.startsWith('status:')).every((c) => c === 'status:dpl_attempt')).toBe(true)
    expect(h.calls).toContain('preflight:https://attempt.vercel.app:P0')
  })

  it('an escalated run hands the Board task back (block for a person) as its last act', async () => {
    h.seedP0 = false
    const result = await repairCase(issue())
    expect(result.status).toBe('stopped')
    expect(h.calls).toContain('escalate:A1:production_changed')
    expect(h.calls.at(-1)).toBe('closeout')
  })

  it('the seeded attempt labels its existing branch first and still preflights its own fresh preview', async () => {
    h.seedP0 = true
    await repairCase(issue())
    const [env, claimed, build] = order('env:parity/LUMA-01/A1-seeded:P0', 'emit:repair.claimed', 'build:parity/LUMA-01/A1-seeded')
    expect(env).toBeGreaterThanOrEqual(0)
    expect(env).toBeLessThan(claimed)
    expect(claimed).toBeLessThan(build)
    expect(h.calls.some((c) => c.startsWith('factory:'))).toBe(false)
  })
})
