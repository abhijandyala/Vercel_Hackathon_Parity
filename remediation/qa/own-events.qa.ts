/**
 * QA: recordOwn (lib/store/case.ts) retry behavior. A workflow step that fails after the event
 * was appended is retried; the retry must neither lose the reducer's derived events nor send a
 * different payload under the same event_id.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parseEvent, type ParityEvent } from '@/lib/domain/contract'

const board = vi.hoisted(() => ({ failNext: false }))
vi.mock('@/lib/integrations/board', () => ({
  replyEvent: vi.fn(async () => {
    if (board.failNext) {
      board.failNext = false
      throw new Error('board unavailable')
    }
    return { message: {}, alreadyPosted: false }
  }),
}))

import { SECRET_ENV, URL_ENV } from '@/lib/integrations/person2'
import { recordOwn } from '@/lib/store/case'
import { eventStore } from '@/lib/store/events'

const ev = (raw: Record<string, unknown>): ParityEvent => {
  const r = parseEvent(raw)
  if (!r.ok) throw new Error(`${r.reason} ${r.detail ?? ''}`)
  return r.event
}

const issue = (caseId: string, thread: string) =>
  ev({
    version: '1.0',
    event_id: `${caseId}:issue`,
    case_id: caseId,
    run_id: 'R1',
    kind: 'issue.opened',
    owner: 2,
    at: '2026-12-13T20:02:00Z',
    data: {
      thread_ref: thread,
      fingerprint: 'fp',
      failed_check: 'new.agent_tool.discount_cents',
      evidence_refs: ['e1'],
      expected_rule: 'HOLIDAY-1',
      allowed_scope: 'agent quote only',
      source_revision: 'B1',
    },
  })

const own = (caseId: string, thread: string, attempt: string, kind: 'repair.claimed' | 'repair.rejected', at: string) =>
  ev({
    version: '1.1',
    event_id: `p3:${caseId}:${attempt}:${kind}`,
    case_id: caseId,
    run_id: 'R1',
    kind,
    owner: 3,
    at,
    data:
      kind === 'repair.claimed'
        ? { thread_ref: thread, attempt, operator: 'parity-repair', source_revision: 'B1' }
        : { thread_ref: thread, attempt, reason: 'scope_gate', violations: [] },
  })

beforeEach(() => {
  vi.stubEnv('BLOB_READ_WRITE_TOKEN', '')
  vi.stubEnv('BLOB_STORE_ID', '')
  vi.stubEnv('PARITY_KEY_P3', '')
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('QA recordOwn retry', () => {
  it('re-forwards the stored payload, not a new one with the same event_id', async () => {
    vi.stubEnv(URL_ENV, 'https://person2.example/api/events')
    vi.stubEnv(SECRET_ENV, 'qa-shared-secret')
    const bodies: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit) => {
        bodies.push(String(init.body))
        return new Response(JSON.stringify({ result: 'accepted' }), { status: 202 })
      }),
    )
    await eventStore().append(issue('QA-FWD', 'sample:qa'))
    await recordOwn(own('QA-FWD', 'sample:qa', 'A1', 'repair.claimed', '2026-12-13T20:03:00.000Z'))
    // The same step retried a second later builds the event again with a fresh `at`.
    await recordOwn(own('QA-FWD', 'sample:qa', 'A1', 'repair.claimed', '2026-12-13T20:03:01.000Z'))
    expect(bodies).toHaveLength(2)
    expect(bodies[1]).toBe(bodies[0])
  })

  it('control: with the Board up, the attempt-cap rejection stores the derived repair.escalated', async () => {
    const C = 'QA-ESC-OK'
    const T = 'task_qa_0'
    await eventStore().append(issue(C, T))
    let t = 3
    const at = () => `2026-12-13T20:${String(t++).padStart(2, '0')}:00.000Z`
    for (const a of ['A1', 'A2', 'A3']) {
      await recordOwn(own(C, T, a, 'repair.claimed', at()))
      await recordOwn(own(C, T, a, 'repair.rejected', at()))
    }
    expect((await eventStore().list(C)).map((e) => e.event_id)).toContain(`p3:${C}:A3:repair.escalated`)
  })

  it('keeps the derived repair.escalated when the Board reply of the triggering event failed once', async () => {
    const C = 'QA-ESC'
    const T = 'task_qa_1' // a real-looking Board task id, so publish() posts to the (mocked) Board
    await eventStore().append(issue(C, T))
    let t = 3
    const at = () => `2026-12-13T20:${String(t++).padStart(2, '0')}:00.000Z`
    for (const a of ['A1', 'A2', 'A3']) {
      expect((await recordOwn(own(C, T, a, 'repair.claimed', at()))).outcome).toBe('applied')
      if (a !== 'A3') expect((await recordOwn(own(C, T, a, 'repair.rejected', at()))).outcome).toBe('applied')
    }
    const last = own(C, T, 'A3', 'repair.rejected', at()) // at the attempt cap: the reducer escalates
    board.failNext = true
    await expect(recordOwn(last)).rejects.toThrow('board unavailable')
    await recordOwn(last) // the step's retry
    const ids = (await eventStore().list(C)).map((e) => e.event_id)
    expect(ids).toContain(`p3:${C}:A3:repair.escalated`)
  })
})
