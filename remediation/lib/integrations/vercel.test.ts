import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDeploymentForSha, DEFAULT_STORE_REPO_ID } from './vercel'

const SHA = 'c'.repeat(40)
const META = { parityAttempt: 'A1', parityRevision: 'P0' }

type Call = { url: URL; method: string; body?: Record<string, unknown> }

function mockFetch(listed: unknown[]) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit = {}) => {
      const url = new URL(input)
      calls.push({ url, method: init.method ?? 'GET', body: init.body ? JSON.parse(String(init.body)) : undefined })
      if (url.pathname === '/v7/deployments') return Response.json({ deployments: listed })
      if (url.pathname === '/v13/deployments') {
        return Response.json({ id: 'dpl_new', url: 'parity-luma-repairs-new.vercel.app', readyState: 'QUEUED', target: null })
      }
      return new Response('unexpected', { status: 500 })
    }),
  )
  return calls
}

beforeEach(() => {
  vi.stubEnv('VERCEL_API_TOKEN', 'test-token')
  vi.stubEnv('VERCEL_TEAM_ID', 'team_test')
  vi.stubEnv('STORE_PROJECT_ID', 'prj_store')
  vi.stubEnv('STORE_REPO_ID', '')
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('createDeploymentForSha', () => {
  it('creates a fresh preview of the sha on the branch, labeled with the attempt and revision', async () => {
    const calls = mockFetch([])
    const r = await createDeploymentForSha('parity/LUMA-01/A1', SHA, META)
    expect(r).toEqual({
      created: true,
      deployment: { id: 'dpl_new', url: 'https://parity-luma-repairs-new.vercel.app', readyState: 'QUEUED', target: null },
    })
    const [list, post] = calls
    expect(list.url.searchParams.get('sha')).toBe(SHA)
    expect(list.url.searchParams.get('meta-parityAttempt')).toBe('A1')
    expect(list.url.searchParams.get('projectId')).toBe('prj_store')
    expect(post.method).toBe('POST')
    expect(post.url.searchParams.get('forceNew')).toBe('1')
    expect(post.url.searchParams.get('teamId')).toBe('team_test')
    expect(post.body).toEqual({
      name: 'parity-luma-repairs',
      project: 'prj_store',
      gitSource: { type: 'github', repoId: DEFAULT_STORE_REPO_ID, ref: 'parity/LUMA-01/A1', sha: SHA },
      meta: { parityAttempt: 'A1', parityRevision: 'P0' },
    })
  })

  it('uses STORE_REPO_ID when set', async () => {
    vi.stubEnv('STORE_REPO_ID', '42')
    const calls = mockFetch([])
    await createDeploymentForSha('parity/LUMA-01/A1', SHA, META)
    expect((calls[1].body!.gitSource as { repoId: unknown }).repoId).toBe('42')
  })

  it('a retry reuses the deployment it already created for this sha and attempt', async () => {
    const calls = mockFetch([
      { uid: 'dpl_auto', url: 'auto.vercel.app', readyState: 'READY', created: 3, meta: {} }, // the push's own build
      { uid: 'dpl_mine', url: 'mine.vercel.app', readyState: 'BUILDING', created: 2, meta: { parityAttempt: 'A1', parityRevision: 'P0' } },
    ])
    const r = await createDeploymentForSha('parity/LUMA-01/A1', SHA, META)
    expect(r.created).toBe(false)
    expect(r.deployment.id).toBe('dpl_mine')
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })
})
