import { createHmac } from 'node:crypto'

import { describe, expect, test, vi } from 'vitest'

import { forwardEvent, liveConfig, mergeEvents, readCase, sign } from './upstream'

const cfg = liveConfig({
  NEXT_PUBLIC_PARITY_CASE_ID: 'LUMA-01',
  PARITY_VERIFIER_URL: 'https://verifier.test/api/events',
  PARITY_REMEDIATION_URL: 'https://repairs.test/',
  PARITY_WEBHOOK_SECRET: 'v-secret',
  PARITY_KEY_P1: 'p1-key',
})

const ev = (id: string, at: string) => ({ event_id: id, at })

describe('liveConfig', () => {
  test('live checks are off without a case id', () => {
    expect(liveConfig({}).caseId).toBeUndefined()
    expect(cfg.repairsBase).toBe('https://repairs.test')
  })
})

test('mergeEvents keeps one copy per event_id, oldest first', () => {
  const merged = mergeEvents(
    [ev('b', '2026-12-13T20:02:00Z'), ev('a', '2026-12-13T20:00:00Z')],
    [ev('a', '2026-12-13T20:00:00Z'), ev('c', '2026-12-13T20:01:00Z')],
  )
  expect(merged.map((e) => (e as { event_id: string }).event_id)).toEqual(['a', 'c', 'b'])
})

test('readCase reads both services, the verifier with its secret', async () => {
  const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url)
    if (u.startsWith('https://repairs.test/api/cases/LUMA-01/events')) {
      return Response.json({ events: [ev('p3', '2026-12-13T20:05:00Z')] })
    }
    expect(u).toBe('https://verifier.test/api/events?case_id=LUMA-01')
    expect((init?.headers as Record<string, string>)['x-parity-secret']).toBe('v-secret')
    return Response.json({ events: [ev('p2', '2026-12-13T20:01:00Z')], state: {} })
  }) as unknown as typeof fetch

  const { events, sources } = await readCase(cfg, fetchImpl)
  expect(events.map((e) => (e as { event_id: string }).event_id)).toEqual(['p2', 'p3'])
  expect(sources).toEqual({ repairs: 'ok', verifier: 'ok' })
})

test('readCase without the verifier secret still reads the public repair list', async () => {
  const fetchImpl = vi.fn(async () => Response.json({ events: [] })) as unknown as typeof fetch
  const { sources } = await readCase({ ...cfg, webhookSecret: undefined }, fetchImpl)
  expect(sources).toEqual({ repairs: 'ok', verifier: 'unconfigured' })
  expect(fetchImpl).toHaveBeenCalledTimes(1)
})

test('sign is sha256 HMAC of the exact body', () => {
  const body = '{"a":1}'
  expect(sign(body, 'k')).toBe(`sha256=${createHmac('sha256', 'k').update(body).digest('hex')}`)
})

test('forwardEvent signs for Person 3 and sends the secret to Person 2', async () => {
  const calls: { url: string; headers: Record<string, string>; body: string }[] = []
  const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(url),
      headers: init?.headers as Record<string, string>,
      body: String(init?.body),
    })
    return new Response(null, { status: String(url).includes('repairs') ? 200 : 202 })
  }) as unknown as typeof fetch

  const event = { event_id: 'run.requested:x', kind: 'run.requested' }
  const sent = await forwardEvent(event, cfg, fetchImpl)

  expect(sent).toEqual({ repairs: 'ok', verifier: 'ok' })
  const repairs = calls.find((c) => c.url === 'https://repairs.test/api/events')!
  expect(repairs.headers['x-parity-signature']).toBe(sign(repairs.body, 'p1-key'))
  const verifier = calls.find((c) => c.url === 'https://verifier.test/api/events')!
  expect(verifier.headers['x-parity-secret']).toBe('v-secret')
  expect(verifier.body).toBe(JSON.stringify(event))
})

test('a verifier timeout counts as pending, a missing key as unconfigured', async () => {
  const fetchImpl = vi.fn(async (url: string | URL | Request) => {
    if (String(url).includes('verifier')) {
      throw Object.assign(new Error('timed out'), { name: 'TimeoutError' })
    }
    return new Response(null, { status: 200 })
  }) as unknown as typeof fetch

  expect(await forwardEvent({}, cfg, fetchImpl)).toEqual({ repairs: 'ok', verifier: 'pending' })
  expect(await forwardEvent({}, { ...cfg, signingKey: undefined }, fetchImpl)).toMatchObject({
    repairs: 'unconfigured',
  })
})
