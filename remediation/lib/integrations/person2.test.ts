import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseEvent, type ParityEvent } from '@/lib/domain/contract'
import { missingEvidence } from '@/lib/domain/evidence'
import { initialState, type CaseState } from '@/lib/domain/state'
import { memoryStore } from '@/lib/store/blobio'
import { createEventStore } from '@/lib/store/events'
import { handleSignedEvent, type InboxDeps, type ReduceResult } from '@/lib/store/inbox'
import { forwardEvent, normalizeInbound, SECRET_HEADER, verifySharedSecret } from './person2'

const line = (line_cents: number, discount_cents: number, shipping_cents: number) => ({
  variant: 'LUMA-100',
  quantity: 1,
  currency: 'USD',
  base_cents: 3999,
  discount_cents,
  line_cents,
  shipping_cents,
  tax_included: false,
  next_action: 'review_cart',
})

// Exactly the shape Person 2's retest.ts:86-102 builds when the agent path never reached a quote.
const p2BlockedRetest = {
  version: '1.0',
  event_id: 'LUMA-01:Vabc1:retest.checked',
  case_id: 'LUMA-01',
  run_id: 'Vabc1',
  kind: 'retest.checked',
  owner: 2,
  at: '2026-12-13T21:00:00.000Z',
  data: {
    parent_run_id: 'R1',
    thread_ref: 'msg_task_1',
    attempt: 'A2',
    preview_revision: 'P1',
    scenario: 'holiday_offer',
    snapshot: 'HOLIDAY-1',
    target_revision: 'P1',
    status: 'blocked',
    expected: { new: line(3199, 800, 0), returning: line(3999, 0, 500) },
    observed: {
      new: { browser: line(3199, 800, 0), agent_tool: null, agent_reported_line_cents: null, evidence_refs: ['t:new:browser', 't:new:agent'] },
      returning: { browser: null, agent_tool: null, agent_reported_line_cents: null, evidence_refs: ['t:ret:browser', 't:ret:agent'] },
    },
    control_status: 'blocked',
    reason: 'path_blocked',
    coverage: { planned: 2, completed: 0, passed: 0, blocked: 2, review: 0, discovery: 'out_of_scope' },
    checks: [{ id: 'new.agent_tool.evidence', cohort: 'new', path: 'agent_tool', gate: 'evidence', status: 'blocked', explanation: 'x' }],
  },
}

// Person 2's intake.ts:166-183 issue.opened: no source_revision/store_ref, thread_ref = Board task id.
const p2Issue = {
  version: '1.0',
  event_id: 'LUMA-01:R1:issue.opened',
  case_id: 'LUMA-01',
  run_id: 'R1',
  kind: 'issue.opened',
  owner: 2,
  at: '2026-12-13T20:02:00.000Z',
  data: {
    thread_ref: 'msg_task_1',
    fingerprint: 'luma|offer|LUMA-100|holiday|US|new|agent_quote',
    failed_check: 'new.agent_tool.discount_cents',
    evidence_refs: ['sample:luma:B1:new:browser', 'sample:luma:B1:new:agent'],
    expected_rule: 'HOLIDAY-1',
    allowed_scope: 'Isolated agent quote promotion calculation only',
  },
}

const preview = {
  version: '1.1',
  event_id: 'p3:LUMA-01:A2:preview.ready',
  case_id: 'LUMA-01',
  run_id: 'R1',
  kind: 'preview.ready',
  owner: 3,
  at: '2026-12-13T20:30:00.000Z',
  data: { thread_ref: 'msg_task_1', attempt: 'A2', preview_revision: 'P1', isolated_target: 'https://x.vercel.app' },
}

describe('normalizeInbound', () => {
  it("Person 2's null paths break our contract as sent, and parse once normalized", () => {
    const raw = parseEvent(p2BlockedRetest)
    expect(raw.ok).toBe(false)
    const fixed = parseEvent(normalizeInbound(p2BlockedRetest))
    expect(fixed.ok).toBe(true)
  })

  it('a dropped null path counts as not observed, so the blocked retest is incomplete evidence', () => {
    const fixed = normalizeInbound(p2BlockedRetest) as typeof p2BlockedRetest
    expect(missingEvidence(fixed.data as never)).toEqual(
      expect.arrayContaining(['new.agent_tool: not observed', 'returning.browser: not observed', 'coverage: 2 blocked']),
    )
  })

  it('does not mutate its input and leaves other kinds alone', () => {
    const before = JSON.stringify(p2BlockedRetest)
    normalizeInbound(p2BlockedRetest)
    expect(JSON.stringify(p2BlockedRetest)).toBe(before)
    expect(normalizeInbound(p2Issue)).toBe(p2Issue)
    expect(normalizeInbound('x')).toBe('x')
  })

  it("Person 2's issue.opened parses as is", () => {
    expect(parseEvent(p2Issue).ok).toBe(true)
  })
})

describe('verifySharedSecret', () => {
  it('matches only the exact configured secret', () => {
    expect(verifySharedSecret('s3cret', 's3cret')).toBe(true)
    expect(verifySharedSecret('s3cret!', 's3cret')).toBe(false)
    expect(verifySharedSecret('', 's3cret')).toBe(false)
    expect(verifySharedSecret('s3cret', undefined)).toBe(false)
  })
})

describe('forwardEvent', () => {
  afterEach(() => vi.unstubAllEnvs())

  const okFetch = (status = 202, body: unknown = { result: 'accepted', emitted: [], errors: [] }) =>
    vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }))

  it("POSTs the bare envelope with Person 2's x-parity-secret header", async () => {
    vi.stubEnv('PARITY_KEY_P3', '')
    const fetchImpl = okFetch()
    const r = await forwardEvent(preview, { url: 'https://p2.example/api/events', secret: 'team', fetchImpl })
    expect(r).toEqual({ status: 'sent', http: 202, result: 'accepted', reason: undefined })
    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('https://p2.example/api/events')
    expect(init?.method).toBe('POST')
    const headers = init?.headers as Record<string, string>
    expect(headers[SECRET_HEADER]).toBe('team')
    expect(headers['x-parity-signature']).toBeUndefined()
    expect(JSON.parse(String(init?.body))).toEqual(preview)
  })

  it('also signs when PARITY_KEY_P3 is set', async () => {
    vi.stubEnv('PARITY_KEY_P3', 'k3')
    const fetchImpl = okFetch()
    await forwardEvent(preview, { url: 'https://p2.example/api/events', secret: 'team', fetchImpl })
    const headers = fetchImpl.mock.calls[0][1]?.headers as Record<string, string>
    expect(headers['x-parity-signature']).toMatch(/^sha256=[0-9a-f]{64}$/)
  })

  it('sends only the kinds Person 2 knows', async () => {
    const fetchImpl = okFetch()
    for (const kind of ['review.requested', 'preview.retired', 'decision.validated']) {
      const r = await forwardEvent({ ...preview, kind }, { url: 'u', secret: 's', fetchImpl })
      expect(r).toEqual({ status: 'skipped', reason: 'not_forwarded_kind' })
    }
    for (const kind of ['repair.claimed', 'repair.rejected', 'repair.released']) {
      expect((await forwardEvent({ ...preview, kind }, { url: 'u', secret: 's', fetchImpl })).status).toBe('sent')
    }
    expect(fetchImpl).toHaveBeenCalledTimes(3)
  })

  it('skips without a URL or a secret', async () => {
    vi.stubEnv('PERSON2_URL', '')
    vi.stubEnv('PERSON2_WEBHOOK_SECRET', '')
    expect(await forwardEvent(preview)).toEqual({ status: 'skipped', reason: 'no_url' })
    expect(await forwardEvent(preview, { url: 'u' })).toEqual({ status: 'skipped', reason: 'no_secret' })
  })

  it('reports a quarantined delivery and a rejection with their reasons', async () => {
    const q = await forwardEvent(preview, {
      url: 'u',
      secret: 's',
      fetchImpl: okFetch(202, { result: 'quarantined', reason: 'parent not yet received' }),
    })
    expect(q).toMatchObject({ status: 'sent', result: 'quarantined', reason: 'parent not yet received' })
    const bad = await forwardEvent(preview, { url: 'u', secret: 's', fetchImpl: okFetch(422, { result: 'rejected', reason: 'unknown kind' }) })
    expect(bad).toEqual({ status: 'failed', http: 422, reason: 'unknown kind' })
  })

  it('a 409 counts as delivered', async () => {
    const r = await forwardEvent(preview, { url: 'u', secret: 's', fetchImpl: okFetch(409, { error: 'conflict' }) })
    expect(r).toMatchObject({ status: 'sent', http: 409 })
  })

  it('reads the secret from PERSON2_WEBHOOK_SECRET', async () => {
    vi.stubEnv('PERSON2_WEBHOOK_SECRET', 'from-env')
    const fetchImpl = okFetch()
    await forwardEvent(preview, { url: 'u', fetchImpl })
    expect((fetchImpl.mock.calls[0][1]?.headers as Record<string, string>)[SECRET_HEADER]).toBe('from-env')
  })

  it('a timeout is pending, not failed (Person 2 retests inside the request)', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => {
      throw new DOMException('timed out', 'TimeoutError')
    })
    expect(await forwardEvent(preview, { url: 'u', secret: 's', fetchImpl })).toEqual({ status: 'pending', reason: 'timeout' })
  })
})

describe("inbox accepts Person 2's webhook", () => {
  function makeDeps(overrides: Partial<InboxDeps> = {}) {
    const store = createEventStore(memoryStore())
    const reduce = vi.fn(
      (state: CaseState, event: ParityEvent): ReduceResult => ({ state: { ...state, log: [...state.log, event] }, effects: [], outcome: 'applied' }),
    )
    const deps: InboxDeps = {
      verify: vi.fn(() => false),
      verifySecret: (given) => verifySharedSecret(given, 'team'),
      parse: parseEvent,
      store,
      initialState,
      reduce,
      startRepair: vi.fn(async () => ({ runId: 'wrun_1', duplicate: false })),
      resume: vi.fn(async () => null),
      ...overrides,
    }
    return { deps, store }
  }

  it('x-parity-secret authenticates issue.opened without an HMAC signature', async () => {
    const { deps, store } = makeDeps()
    const r = await handleSignedEvent(deps, JSON.stringify(p2Issue), null, 'team')
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ outcome: 'applied', run_id: 'wrun_1' })
    expect(await store.list('LUMA-01')).toHaveLength(1)
  })

  it('the shared secret never authenticates an owner-1 event (decisions need the P1 HMAC)', async () => {
    const { deps } = makeDeps()
    const decision = { ...p2Issue, kind: 'decision.recorded', owner: 1 }
    const r = await handleSignedEvent(deps, JSON.stringify(decision), null, 'team')
    expect(r.status).toBe(401)
  })

  it('a wrong secret is 401', async () => {
    const { deps } = makeDeps()
    const r = await handleSignedEvent(deps, JSON.stringify(p2Issue), null, 'nope')
    expect(r.status).toBe(401)
  })

  it('a blocked retest with null paths is applied, not invalid', async () => {
    const { deps } = makeDeps()
    const r = await handleSignedEvent(deps, JSON.stringify(p2BlockedRetest), null, 'team')
    expect(r.status).toBe(200)
    expect(r.body.outcome).toBe('applied')
  })
})
