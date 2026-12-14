import { expect, test } from 'vitest'

import { parseEvent } from '@/lib/contract/parse'

import { liveRunRequest, nextRunId } from './runCheck'

test('run ids count up from R1', () => {
  expect(nextRunId([])).toBe('R1')
  expect(nextRunId([{ run_id: 'R1' }, { run_id: 'R3' }])).toBe('R4')
})

test('the live run request is a valid run.requested for the case', () => {
  const m = liveRunRequest('LUMA-01', [], 'press-1')
  expect(parseEvent(m).ok).toBe(true)
  expect(m).toMatchObject({ case_id: 'LUMA-01', run_id: 'R1', kind: 'run.requested', owner: 1 })
  expect(m.data).toMatchObject({
    store_ref: 'sample:luma',
    target_revision: 'B1',
    snapshot: 'HOLIDAY-1',
  })
  // One press, one event id; a new press, a new one.
  expect(liveRunRequest('LUMA-01', [], 'press-1').event_id).toBe(m.event_id)
  expect(liveRunRequest('LUMA-01', [], 'press-2').event_id).not.toBe(m.event_id)
})
