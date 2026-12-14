import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { buildRunRequested } from '@/lib/feed/outbound'
import { LIVE_RUN_DATA } from '@/lib/live/runCheck'

import { GET, POST } from './route'

const run = (caseId: string) =>
  buildRunRequested({ caseId, runId: 'R1', idempotencyKey: 'k', data: LIVE_RUN_DATA })
const post = (body: unknown) =>
  POST(new Request('http://x/api/live/events', { method: 'POST', body: JSON.stringify(body) }))

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_PARITY_CASE_ID', 'LUMA-01')
  vi.stubEnv('PARITY_WEBHOOK_SECRET', 's')
  vi.stubEnv('PARITY_KEY_P1', 'k')
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('live checks off: GET and POST say so', async () => {
  vi.stubEnv('NEXT_PUBLIC_PARITY_CASE_ID', '')
  expect((await GET()).status).toBe(503)
  expect((await post(run('LUMA-01'))).status).toBe(503)
})

test('refuses anything but our own messages for our own case', async () => {
  const fetchSpy = vi.fn()
  vi.stubGlobal('fetch', fetchSpy)
  expect((await post({ nope: true })).status).toBe(400)
  expect((await post(run('OTHER-01'))).status).toBe(403)
  const theirs = { ...run('LUMA-01'), kind: 'run.checked', owner: 2 }
  expect((await post(theirs)).status).toBe(400)
  expect(fetchSpy).not.toHaveBeenCalled()
})

test('forwards a valid run request to both services', async () => {
  const fetchSpy = vi.fn(async () => new Response(null, { status: 200 }))
  vi.stubGlobal('fetch', fetchSpy)
  const res = await post(run('LUMA-01'))
  expect(res.status).toBe(200)
  expect(await res.json()).toMatchObject({ ok: true, sent: { repairs: 'ok', verifier: 'ok' } })
  expect(fetchSpy).toHaveBeenCalledTimes(2)
})
