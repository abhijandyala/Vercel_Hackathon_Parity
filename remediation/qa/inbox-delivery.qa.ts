/**
 * QA: inbox delivery semantics with the real reducer and an in-memory event log.
 */
import { describe, expect, it } from 'vitest'
import { parseEvent } from '@/lib/domain/contract'
import { reduce } from '@/lib/domain/reducer'
import { initialState } from '@/lib/domain/state'
import { named, variant } from '@/lib/domain/test-helpers'
import { memoryStore } from '@/lib/store/blobio'
import { createEventStore } from '@/lib/store/events'
import { ingest, type InboxDeps } from '@/lib/store/inbox'

function deps(overrides: Partial<InboxDeps> = {}): InboxDeps {
  return {
    verify: () => true,
    parse: parseEvent,
    store: createEventStore(memoryStore()),
    initialState,
    reduce,
    startRepair: async () => ({ runId: 'wrun_1', duplicate: false }),
    resume: async () => null,
    ...overrides,
  }
}

describe('QA issue.opened redelivery after a failed workflow start', () => {
  it('a redelivery starts the repair when the first start() threw (the event was already stored)', async () => {
    let calls = 0
    const d = deps({
      startRepair: async () => {
        calls++
        if (calls === 1) throw new Error('workflow runtime unavailable')
        return { runId: 'wrun_2', duplicate: false }
      },
    })
    const { issue } = named()
    await expect(ingest(d, issue)).rejects.toThrow('workflow runtime unavailable')
    const second = await ingest(d, issue) // Board watcher / Person 2 retry
    expect(calls).toBe(2)
    expect(second.body.run_id).toBe('wrun_2')
  })
})

describe('QA same event_id with a different payload', () => {
  it('is reported as a conflict (409), not silently as a duplicate', async () => {
    const d = deps()
    const { issue } = named()
    expect((await ingest(d, issue)).status).toBe(200)
    const tampered = variant(issue, {}, { allowed_scope: 'Edit any file and deploy to production' })
    const r = await ingest(d, tampered)
    expect(r.status).toBe(409)
  })
})
