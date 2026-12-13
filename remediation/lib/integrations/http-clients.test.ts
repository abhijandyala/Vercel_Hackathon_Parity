import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildRepairBody, triggerRepair } from './factory'
import { findPrForBranch, getPrFiles, prBody } from './github'
import { probeQuote, probeRevision } from './store-probe'
import { findDeploymentForSha, productionDeploymentId, setBranchEnv, waitReady } from './vercel'

type Call = { url: string; init: RequestInit }

function mockFetch(...responses: (unknown | Response)[]) {
  const calls: Call[] = []
  const fn = vi.fn(async (url: string | URL, init: RequestInit = {}) => {
    calls.push({ url: String(url), init })
    const next = responses.shift()
    return next instanceof Response ? next : Response.json(next)
  })
  vi.stubGlobal('fetch', fn)
  return calls
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('github', () => {
  it('finds the newest PR for a branch on the fork, unauthenticated without a token', async () => {
    vi.stubEnv('GITHUB_TOKEN', '')
    const calls = mockFetch([
      { number: 3, state: 'closed', merged_at: null, title: 'a', body: null, html_url: 'u3', head: { sha: 'aaa', ref: 'fix' } },
      { number: 7, state: 'open', merged_at: null, title: 'b', body: 'brief', html_url: 'u7', head: { sha: 'bbb', ref: 'fix' } },
    ])
    const pr = await findPrForBranch('parity/LUMA-01/a1')
    expect(pr).toMatchObject({ number: 7, headSha: 'bbb', body: 'brief', merged: false })
    const url = new URL(calls[0].url)
    expect(url.pathname).toBe('/repos/cibarbia05/parity-luma-repairs/pulls')
    expect(url.searchParams.get('head')).toBe('cibarbia05:parity/LUMA-01/a1')
    expect(url.searchParams.get('state')).toBe('all')
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBeUndefined()
  })

  it('returns null when no PR exists, and sends the token when set', async () => {
    vi.stubEnv('GITHUB_TOKEN', 'ghp_x')
    const calls = mockFetch([])
    expect(await findPrForBranch('b')).toBeNull()
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe('Bearer ghp_x')
  })

  it('maps files and flags a withheld patch', async () => {
    mockFetch([
      { filename: 'lib/store/policy.ts', status: 'modified', patch: '@@ -1 +1 @@' },
      { filename: 'img.png', status: 'added' },
      { filename: 'b.ts', status: 'renamed', previous_filename: 'a.ts', patch: '' },
    ])
    const files = await getPrFiles(7)
    expect(files[0]).toMatchObject({ path: 'lib/store/policy.ts', status: 'modified', patchMissing: false })
    expect(files[1]).toMatchObject({ path: 'img.png', status: 'added', patch: '', patchMissing: true })
    expect(files[2]).toMatchObject({ status: 'renamed', previousPath: 'a.ts' })
  })

  it('reads the PR body, and throws on a non-2xx', async () => {
    mockFetch({ number: 7, state: 'open', merged_at: null, title: 't', body: 'hello', html_url: 'u', head: { sha: 's', ref: 'r' } })
    expect(await prBody(7)).toBe('hello')
    mockFetch(new Response('nope', { status: 404 }))
    await expect(prBody(8)).rejects.toThrow('github answered 404')
  })
})

describe('vercel', () => {
  beforeEach(() => {
    vi.stubEnv('VERCEL_API_TOKEN', 'vt')
    vi.stubEnv('VERCEL_TEAM_ID', 'team_1')
    vi.stubEnv('STORE_PROJECT_ID', 'prj_store')
  })

  it('upserts a branch-scoped preview env var', async () => {
    const calls = mockFetch({ created: { id: 'env_1' }, failed: [] })
    expect(await setBranchEnv('parity/x', 'PARITY_CASE', 'LUMA-01')).toEqual({ id: 'env_1' })
    const url = new URL(calls[0].url)
    expect(url.pathname).toBe('/v10/projects/prj_store/env')
    expect(url.searchParams.get('upsert')).toBe('true')
    expect(url.searchParams.get('teamId')).toBe('team_1')
    expect(JSON.parse(calls[0].init.body as string)).toEqual({
      key: 'PARITY_CASE',
      value: 'LUMA-01',
      type: 'encrypted',
      target: ['preview'],
      gitBranch: 'parity/x',
    })
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe('Bearer vt')
  })

  it('throws when the API reports a failed env var', async () => {
    mockFetch({ failed: [{ error: { code: 'ENV_CONFLICT', message: 'exists' } }] })
    await expect(setBranchEnv('b', 'K', 'v')).rejects.toThrow('ENV_CONFLICT')
  })

  it('finds the newest deployment for a sha with an immutable https URL', async () => {
    const calls = mockFetch({
      deployments: [
        { uid: 'dpl_old', url: 'old.vercel.app', readyState: 'READY', created: 1 },
        { uid: 'dpl_new', url: 'new.vercel.app', readyState: 'BUILDING', created: 2 },
      ],
    })
    expect(await findDeploymentForSha('abc')).toEqual({ id: 'dpl_new', url: 'https://new.vercel.app', readyState: 'BUILDING', target: null })
    const url = new URL(calls[0].url)
    expect(url.pathname).toBe('/v7/deployments')
    expect(url.searchParams.get('sha')).toBe('abc')
    expect(url.searchParams.get('projectId')).toBe('prj_store')
  })

  it('waits until READY', async () => {
    mockFetch(
      { id: 'dpl_1', url: 'x.vercel.app', readyState: 'BUILDING' },
      { id: 'dpl_1', url: 'x.vercel.app', readyState: 'READY' },
    )
    expect(await waitReady('dpl_1', 5_000, 1)).toMatchObject({ readyState: 'READY', url: 'https://x.vercel.app' })
  })

  it('stops on ERROR', async () => {
    mockFetch({ id: 'dpl_1', url: 'x.vercel.app', readyState: 'ERROR' })
    await expect(waitReady('dpl_1', 5_000, 1)).rejects.toThrow('ended ERROR')
  })

  it('picks the newest non-staged READY production deployment', async () => {
    const calls = mockFetch({
      deployments: [
        { uid: 'dpl_staged', url: 's.vercel.app', readyState: 'READY', readySubstate: 'STAGED', created: 3 },
        { uid: 'dpl_prod', url: 'p.vercel.app', readyState: 'READY', readySubstate: 'PROMOTED', created: 2 },
      ],
    })
    expect(await productionDeploymentId()).toBe('dpl_prod')
    const url = new URL(calls[0].url)
    expect(url.searchParams.get('target')).toBe('production')
    expect(url.searchParams.get('state')).toBe('READY')
  })
})

describe('factory', () => {
  beforeEach(() => {
    vi.stubEnv('FACTORY_AUTOMATION_URL', 'https://api.factory.ai/api/webhooks/automations/w1')
    vi.stubEnv('FACTORY_AUTOMATION_SECRET', 's3cret')
  })
  const meta = { case_id: 'LUMA-01', attempt: 'A1', branch: 'parity/LUMA-01/A1', preview_revision: 'r1' }

  it('posts JSON with the secret header; nonce defaults to case:attempt; no timestamp', async () => {
    const calls = mockFetch(new Response('ok'))
    const a = await triggerRepair('brief text', meta)
    expect(a.nonce).toBe('LUMA-01:A1')
    expect(calls[0].init.method).toBe('POST')
    expect((calls[0].init.headers as Record<string, string>)['X-Webhook-Secret']).toBe('s3cret')
    const sent = JSON.parse(calls[0].init.body as string)
    expect(sent).toEqual({ source: 'parity-remediation', kind: 'repair.requested', ...meta, brief: 'brief text', nonce: 'LUMA-01:A1' })
  })

  it('a retry of the same attempt sends byte-identical bodies, even later in time', async () => {
    const calls = mockFetch(new Response('ok'), new Response('ok'))
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date('2026-12-13T20:03:00Z'))
      await triggerRepair('brief text', meta)
      vi.setSystemTime(new Date('2026-12-13T20:03:20Z'))
      await triggerRepair('brief text', meta)
    } finally {
      vi.useRealTimers()
    }
    expect(calls[1].init.body).toBe(calls[0].init.body)
  })

  it('takes a caller nonce, and another attempt gets another body', async () => {
    const calls = mockFetch(new Response('ok'), new Response('ok'))
    const r = await triggerRepair('brief text', meta, 'step_123')
    expect(r.nonce).toBe('step_123')
    expect(JSON.parse(calls[0].init.body as string).nonce).toBe('step_123')
    await triggerRepair('brief text', { ...meta, attempt: 'A2', branch: 'parity/LUMA-01/A2' })
    expect(calls[1].init.body).not.toBe(calls[0].init.body)
  })

  it('refuses a body over 200 KiB before sending', async () => {
    const calls = mockFetch()
    await expect(triggerRepair('x'.repeat(205 * 1024), meta)).rejects.toThrow('200 KiB')
    expect(calls).toHaveLength(0)
  })

  it('throws on 401', async () => {
    mockFetch(new Response('bad secret', { status: 401 }))
    await expect(triggerRepair('b', meta)).rejects.toThrow('factory answered 401')
  })

  it('builds a body carrying the meta', () => {
    expect(JSON.parse(buildRepairBody('b', meta, 'n1'))).toMatchObject({ nonce: 'n1', case_id: 'LUMA-01' })
  })
})

describe('store-probe', () => {
  it('posts the fixed quote request', async () => {
    vi.stubEnv('VERCEL_AUTOMATION_BYPASS_SECRET', 'byp')
    const calls = mockFetch({ store_ref: 's', revision: 'r2', snapshot: 'h1', quoted_at: 't', request: {}, quote: { line_cents: 100 } })
    const q = await probeQuote('https://store-abc.vercel.app/', 'returning')
    expect(q.revision).toBe('r2')
    expect(calls[0].url).toBe('https://store-abc.vercel.app/api/sample-store/quote')
    expect(JSON.parse(calls[0].init.body as string)).toEqual({ variant: 'LUMA-100', quantity: 1, shopper: 'returning', market: 'US', currency: 'USD' })
    expect((calls[0].init.headers as Record<string, string>)['x-vercel-protection-bypass']).toBe('byp')
    expect(calls[0].init.signal).toBeInstanceOf(AbortSignal)
  })

  it('reads the revision, and throws on a 422', async () => {
    mockFetch({ revision: 'r9', actions: [] })
    expect(await probeRevision('https://s.vercel.app')).toBe('r9')
    mockFetch(new Response('{"error":"bad_variant"}', { status: 422 }))
    await expect(probeQuote('https://s.vercel.app', 'new')).rejects.toThrow('store answered 422')
  })
})
