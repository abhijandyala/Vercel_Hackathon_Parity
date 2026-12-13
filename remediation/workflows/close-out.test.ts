/** closeOutStep against the real reducer and in-memory log, with the Board mocked. */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const board = vi.hoisted(() => ({ calls: [] as unknown[][] }))
vi.mock('@/lib/integrations/board', () => ({
  blockTask: vi.fn(async (...args: unknown[]) => {
    board.calls.push(['block', ...args])
    return { ok: true, task: {} }
  }),
  releaseTask: vi.fn(async (...args: unknown[]) => {
    board.calls.push(['release', ...args])
    return { ok: true, task: {} }
  }),
  replyEvent: vi.fn(async () => ({ message: {}, alreadyPosted: false })),
  buildReplyText: vi.fn(() => ''),
}))

import { parseEvent, type ParityEvent } from '@/lib/domain/contract'
import { eventStore } from '@/lib/store/events'
import { closeOutStep } from './repair-steps'

const ev = (raw: Record<string, unknown>): ParityEvent => {
  const r = parseEvent(raw)
  if (!r.ok) throw new Error(`${r.reason} ${r.detail ?? ''}`)
  return r.event
}
const issue = (caseId: string) =>
  ev({
    version: '1.1',
    event_id: `${caseId}:issue`,
    case_id: caseId,
    run_id: 'R1',
    kind: 'issue.opened',
    owner: 2,
    at: '2026-12-13T20:02:00Z',
    data: { thread_ref: '812', fingerprint: 'fp', failed_check: 'x', evidence_refs: ['e'], expected_rule: 'HOLIDAY-1', allowed_scope: 'agent quote', source_revision: 'B1' },
  })

beforeEach(() => {
  board.calls = []
  vi.stubEnv('BLOB_READ_WRITE_TOKEN', '')
  vi.stubEnv('BLOB_STORE_ID', '')
})

describe('closeOutStep', () => {
  it('blocks an escalated case for a person, with the reason, as needs_input', async () => {
    await eventStore().append(issue('CO-1'))
    await eventStore().append(
      ev({
        version: '1.1',
        event_id: 'p3:CO-1:A1:repair.escalated:pipeline_error',
        case_id: 'CO-1',
        run_id: 'R1',
        kind: 'repair.escalated',
        owner: 3,
        at: '2026-12-13T20:05:00Z',
        data: { thread_ref: '812', attempt: 'A1', question: 'The repair pipeline failed: boom', answer_owner: 3, reason_code: 'pipeline_error' },
      }),
    )
    expect(await closeOutStep('CO-1', '812', 'CO-1:fp')).toBe('blocked')
    expect(board.calls).toEqual([['block', '812', 'CO-1:fp', 'Escalated (pipeline_error): The repair pipeline failed: boom', 'needs_input']])
  })

  it('releases a case that stopped without escalation', async () => {
    await eventStore().append(issue('CO-2'))
    expect(await closeOutStep('CO-2', '812', 'CO-2:fp')).toBe('released')
    expect(board.calls[0][0]).toBe('release')
  })

  it('leaves sample threads alone', async () => {
    expect(await closeOutStep('CO-3', 'sample:board:01', 'k')).toBe('sample_thread')
    expect(board.calls).toEqual([])
  })
})
