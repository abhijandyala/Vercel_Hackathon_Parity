/**
 * End to end, minus the network: our real route and live feed, against scripted stand-ins for
 * Person 2's verifier and Person 3's repair service. The stand-ins check our auth the way the
 * real services do (x-parity-secret; HMAC of the exact body) and answer with the recorded LUMA-01
 * messages. Pressing "Run a check" and "Approve fix" must reach both, and the dashboard's reducer
 * must end with the full case.
 */
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { GET, POST } from '@/app/api/live/events/route'
import { approval } from '@/lib/case/selectors'
import { emptyCase, reduceAll } from '@/lib/case/reducer'
import { LUMA_01_EVENTS } from '@/fixtures/luma-01'
import { createLiveFeed } from '@/lib/feed/feed'
import { buildDecisionRecorded } from '@/lib/feed/outbound'

import { liveRunRequest } from './runCheck'
import { sign } from './upstream'

const SECRET = 'verifier-secret'
const KEY = 'p1-signing-key'
const recorded = LUMA_01_EVENTS.slice(1, 9) // what the services write after our request
const byOwner = (o: number) => recorded.filter((e) => e.owner === o)

let p2: unknown[]
let p3: unknown[]
let refused: string[]

function services(url: string, init?: RequestInit): Response {
  const headers = (init?.headers ?? {}) as Record<string, string>
  const body = init?.body ? String(init.body) : ''
  if (url.startsWith('https://repairs.test/api/cases/LUMA-01/events')) {
    return Response.json({ case_id: 'LUMA-01', count: p3.length, events: p3 })
  }
  if (url.startsWith('https://verifier.test/api/events?case_id=LUMA-01')) {
    if (headers['x-parity-secret'] !== SECRET) return new Response(null, { status: 401 })
    return Response.json({ events: p2, state: {} })
  }
  if (url === 'https://repairs.test/api/events') {
    if (headers['x-parity-signature'] !== sign(body, KEY)) {
      refused.push('p3')
      return new Response(null, { status: 401 })
    }
    const e = JSON.parse(body)
    p3.push(e)
    if (e.kind === 'run.requested') p3.push(...byOwner(3))
    return Response.json({ outcome: 'applied' })
  }
  if (url === 'https://verifier.test/api/events') {
    if (headers['x-parity-secret'] !== SECRET) {
      refused.push('p2')
      return new Response(null, { status: 401 })
    }
    const e = JSON.parse(body)
    p2.push(e)
    if (e.kind === 'run.requested') p2.push(...byOwner(2))
    return new Response(null, { status: 202 })
  }
  return new Response(null, { status: 404 })
}

beforeEach(() => {
  p2 = []
  p3 = []
  refused = []
  vi.stubEnv('NEXT_PUBLIC_PARITY_CASE_ID', 'LUMA-01')
  vi.stubEnv('PARITY_VERIFIER_URL', 'https://verifier.test/api/events')
  vi.stubEnv('PARITY_REMEDIATION_URL', 'https://repairs.test')
  vi.stubEnv('PARITY_WEBHOOK_SECRET', SECRET)
  vi.stubEnv('PARITY_KEY_P1', KEY)
  vi.stubGlobal(
    'fetch',
    vi.fn(async (u: string | URL | Request, i?: RequestInit) => services(String(u), i)),
  )
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

/** The browser's fetch, pointed at our route handlers. */
const browser = (async (_url: string | URL | Request, init?: RequestInit) =>
  init?.method === 'POST'
    ? POST(new Request('http://app/api/live/events', { method: 'POST', body: init.body }))
    : GET()) as unknown as typeof fetch

test('run a check, see the case fill in, approve the fix: both services hear us', async () => {
  const feed = createLiveFeed({ fetchImpl: browser, intervalMs: 20 })
  const seen: unknown[] = []
  const stop = feed.subscribe((m) => seen.push(m))
  await vi.waitFor(() => expect(feed.status()).toBe('connected'))

  // 1. "Run a check"
  const run = liveRunRequest('LUMA-01', [], 'press-1')
  expect(await feed.send(run)).toEqual({ ok: true, event_id: run.event_id })
  expect(p2).toContainEqual(run)
  expect(p3).toContainEqual(run)

  // 2. The dashboard polls and rebuilds the case from both services.
  await vi.waitFor(() => {
    const state = reduceAll(emptyCase('LUMA-01'), seen)
    expect(state.events).toHaveLength(9)
    expect(state.rejected).toEqual([])
  })
  const state = reduceAll(emptyCase('LUMA-01'), seen)
  const gate = approval(state)
  expect(gate).toMatchObject({ canApprove: true, attempt: 'A2', preview_revision: 'P1' })

  // 3. "Approve fix", with the fields Person 3 checks.
  const decision = buildDecisionRecorded({
    caseId: 'LUMA-01',
    runId: 'R3',
    idempotencyKey: 'approve',
    data: {
      reviewer: 'demo@parity.test',
      attempt: 'A2',
      preview_revision: 'P1',
      decision: 'approve_for_release_review',
      production_changed: false,
      thread_ref: 'sample:board:01',
      retest_run_id: 'R3',
    },
  })
  expect(await feed.send(decision)).toMatchObject({ ok: true })
  expect(p3.at(-1)).toMatchObject({
    kind: 'decision.recorded',
    data: { thread_ref: 'sample:board:01', retest_run_id: 'R3' },
  })
  expect(p2.at(-1)).toEqual(p3.at(-1))
  expect(refused).toEqual([])
  stop()
})

test('without the signing key nothing is sent as delivered', async () => {
  vi.stubEnv('PARITY_KEY_P1', '')
  const feed = createLiveFeed({ fetchImpl: browser })
  const sent = await feed.send(liveRunRequest('LUMA-01', [], 'press-2'))
  expect(sent).toEqual({ ok: false, reason: 'not_delivered' })
})
