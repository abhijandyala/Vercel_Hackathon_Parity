import { describe, expect, it, vi } from 'vitest'
import type { ParityEvent } from '@/lib/domain/contract'
import { named, sampleEvents, variant } from '@/lib/domain/test-helpers'
import { handlePost, TOOLS } from './mcp'
import {
  getCase,
  listEvidence,
  memoryRateLimiter,
  requestRepairProposal,
  tokenMatches,
  type DevAccessDeps,
} from './tools'

const TOKEN = 'test-devaccess-token-0123456789'

function deps(over: Partial<DevAccessDeps> = {}, events: ParityEvent[] = sampleEvents()) {
  const listEvents = vi.fn(async (caseId: string) => events.filter((e) => e.case_id === caseId))
  const d: DevAccessDeps = {
    configuredToken: TOKEN,
    listEvents,
    limiter: memoryRateLimiter(),
    now: () => 0,
    ...over,
  }
  return { d, listEvents }
}

const access = { token: TOKEN, case_id: 'LUMA-01' }

describe('auth', () => {
  it('denies everything when no token is configured, without reading the store', async () => {
    const { d, listEvents } = deps({ configuredToken: undefined })
    for (const call of [getCase, listEvidence, requestRepairProposal]) {
      const r = await call(d, access)
      expect(r).toMatchObject({ ok: false, error: 'not_authorized' })
    }
    expect(listEvents).not.toHaveBeenCalled()
  })

  it('denies a missing or wrong token', async () => {
    const { d, listEvents } = deps()
    expect(await getCase(d, { case_id: 'LUMA-01' })).toMatchObject({ ok: false, error: 'not_authorized' })
    expect(await getCase(d, { ...access, token: `${TOKEN}x` })).toMatchObject({ ok: false, error: 'not_authorized' })
    expect(await getCase(d, { ...access, token: '' })).toMatchObject({ ok: false, error: 'not_authorized' })
    expect(listEvents).not.toHaveBeenCalled()
  })

  it('checks auth before the case id, so a bad id reveals nothing to a caller without a token', async () => {
    const { d } = deps()
    expect(await getCase(d, { case_id: '../etc' })).toMatchObject({ error: 'not_authorized' })
  })

  it('compares tokens of different lengths without throwing', () => {
    expect(tokenMatches('a', 'abcdef')).toBe(false)
    expect(tokenMatches(TOKEN, TOKEN)).toBe(true)
    expect(tokenMatches('', '')).toBe(false)
  })
})

describe('tenant and case identity', () => {
  it('rejects any tenant but sample', async () => {
    const { d, listEvents } = deps()
    expect(await getCase(d, { ...access, tenant: 'acme' })).toMatchObject({ ok: false, error: 'unknown_tenant' })
    expect(listEvents).not.toHaveBeenCalled()
    expect(await getCase(d, { ...access, tenant: 'sample' })).toMatchObject({ ok: true })
  })

  it.each(['luma-01', 'LUMA01', 'LUMA-01/../x', '', 'LUMA-1', 'A-01'])('rejects malformed case id %j', async (id) => {
    const { d, listEvents } = deps()
    expect(await listEvidence(d, { ...access, case_id: id })).toMatchObject({ ok: false, error: 'invalid_case_id' })
    expect(listEvents).not.toHaveBeenCalled()
  })

  it('answers case_not_found for a well-formed id with no events', async () => {
    const { d } = deps()
    expect(await getCase(d, { ...access, case_id: 'LUMA-99' })).toMatchObject({ ok: false, error: 'case_not_found' })
  })
})

describe('rate limit', () => {
  it('limits per token in a fixed window', async () => {
    let now = 0
    const { d } = deps({ limiter: memoryRateLimiter(2, 1000), now: () => now })
    expect((await getCase(d, access)).ok).toBe(true)
    expect((await getCase(d, access)).ok).toBe(true)
    expect(await getCase(d, access)).toMatchObject({ ok: false, error: 'rate_limited', retry_after_s: 1 })
    now = 1000
    expect((await getCase(d, access)).ok).toBe(true)
  })
})

describe('getCase', () => {
  it('summarizes the sample case through the reducer', async () => {
    const { d } = deps()
    const r = await getCase(d, access)
    if (!r.ok) throw new Error(r.message)
    expect(r.data.case_id).toBe('LUMA-01')
    expect(r.data.event_count).toBe(10)
    expect(r.data.current_attempt?.attempt).toBe('A2')
    expect(r.data.verdicts.map((v) => [v.attempt, v.historical])).toEqual([
      ['A1', true],
      ['A2', false],
    ])
    expect(r.data.status).toBe('decided')
    expect(r.data.decision?.outcome).toBe('accepted')
    expect(r.data.production_unchanged).toBe(true)
    expect(r.data.verified).toBe(true)
  })

  it('is not verified before the independent retest', async () => {
    const { d } = deps({}, sampleEvents().slice(0, 8)) // through previewP1
    const r = await getCase(d, access)
    if (!r.ok) throw new Error(r.message)
    expect(r.data.verified).toBe(false)
    expect(r.data.status).toBe('awaiting_retest')
  })
})

describe('redaction', () => {
  it('masks secret-shaped values and credential-named keys in summaries and evidence', async () => {
    const n = named()
    const leaky = variant(n.previewP1, {}, {
      pr_url: 'https://example.test/pr?x=ghp_abcdefghijklmnopqrstuvwxyz0123',
      api_key: 'plain-value',
      changed_scope: 'Bearer abcdefghijklmnopqrstuvwxyz',
    })
    const events = sampleEvents().map((e) => (e.event_id === leaky.event_id ? leaky : e))
    const { d } = deps({}, events)

    const ev = await listEvidence(d, access)
    const text = JSON.stringify(ev)
    expect(text).not.toContain('ghp_abcdefghijklmnopqrstuvwxyz0123')
    expect(text).not.toContain('plain-value')
    expect(text).not.toContain('Bearer abcdefghijklmnopqrstuvwxyz')

    const summary = JSON.stringify(await getCase(d, access))
    expect(summary).not.toContain('ghp_abcdefghijklmnopqrstuvwxyz0123')
  })

  it('filters by kind and caps to the newest events', async () => {
    const { d } = deps()
    const r = await listEvidence(d, { ...access, kind: 'retest.checked', limit: 1 })
    if (!r.ok) throw new Error(r.message)
    expect(r.data.events.map((e) => e.event_id)).toEqual([named().retestP1.event_id])
    expect(r.data.total).toBe(10)
  })
})

describe('requestRepairProposal', () => {
  it('never starts work: only the read dependency exists and it reports not_started with the gates', async () => {
    const append = vi.fn()
    const { d, listEvents } = deps()
    const r = await requestRepairProposal({ ...d, ...({ append } as object) }, access)
    if (!r.ok) throw new Error(r.message)
    expect(r.data.started).toBe(false)
    expect(r.data.status).toBe('not_started')
    expect(r.data.gates.join(' ')).toMatch(/Board task/)
    expect(r.data.gates.join(' ')).toMatch(/independent retest/)
    expect(r.data.gates.join(' ')).toMatch(/merchant/)
    expect(append).not.toHaveBeenCalled()
    expect(listEvents).toHaveBeenCalledTimes(1)
  })

  it('is denied without a token', async () => {
    const { d } = deps()
    expect(await requestRepairProposal(d, { case_id: 'LUMA-01', token: null })).toMatchObject({ error: 'not_authorized' })
  })
})

describe('MCP endpoint', () => {
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    new Request('http://localhost:3000/api/mcp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        authorization: `Bearer ${TOKEN}`,
        host: 'localhost:3000',
        ...headers,
      },
      body: JSON.stringify(body),
    })

  it('401s without the bearer token', async () => {
    const { d } = deps()
    const res = await handlePost(post({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, { authorization: '' }), d)
    expect(res.status).toBe(401)
    expect(res.headers.get('www-authenticate')).toMatch(/Bearer/)
  })

  it('403s a foreign browser Origin', async () => {
    const { d } = deps()
    const res = await handlePost(post({ jsonrpc: '2.0', id: 1, method: 'ping' }, { origin: 'https://evil.test' }), d)
    expect(res.status).toBe(403)
  })

  it('initializes, lists the three tools and calls one', async () => {
    const { d } = deps()
    const init = await (
      await handlePost(post({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } }), d)
    ).json()
    expect(init.result.protocolVersion).toBe('2025-06-18')
    expect(init.result.capabilities.tools).toBeDefined()

    const note = await handlePost(post({ jsonrpc: '2.0', method: 'notifications/initialized' }), d)
    expect(note.status).toBe(202)

    const list = await (await handlePost(post({ jsonrpc: '2.0', id: 2, method: 'tools/list' }), d)).json()
    expect(list.result.tools.map((t: { name: string }) => t.name)).toEqual(TOOLS.map((t) => t.name))

    const call = await (
      await handlePost(post({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'parity_get_case', arguments: { case_id: 'LUMA-01' } } }), d)
    ).json()
    expect(call.result.isError).toBe(false)
    expect(JSON.parse(call.result.content[0].text).case_id).toBe('LUMA-01')

    const bad = await (
      await handlePost(post({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'parity_get_case', arguments: { case_id: 'nope' } } }), d)
    ).json()
    expect(bad.result.isError).toBe(true)

    const unknown = await (await handlePost(post({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'rm_rf' } }), d)).json()
    expect(unknown.error.code).toBe(-32602)
  })

  it('rejects an unsupported protocol version header', async () => {
    const { d } = deps()
    const res = await handlePost(post({ jsonrpc: '2.0', id: 1, method: 'ping' }, { 'mcp-protocol-version': '1999-01-01' }), d)
    expect(res.status).toBe(400)
  })
})
