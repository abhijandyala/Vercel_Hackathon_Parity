import { afterEach, describe, expect, it, vi } from 'vitest'
import { startWorkstream } from './factory-workstreams'

afterEach(() => vi.unstubAllEnvs())

describe('startWorkstream', () => {
  it('posts the documented body with the bearer key and returns the session', async () => {
    vi.stubEnv('FACTORY_API_KEY', 'k-test')
    vi.stubEnv('FACTORY_WORKSTREAM_ENVIRONMENT_ID', 'env-1')
    const fetchImpl = vi.fn(async () => Response.json({ sessionId: 's-1', computerId: 'c', messageId: 'm' }, { status: 201 }))
    const r = await startWorkstream('T', 'B', fetchImpl as unknown as typeof fetch)
    expect(r).toEqual({ sessionId: 's-1', url: 'https://app.factory.ai/sessions/s-1' })
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.factory.ai/api/v0/sessions/workstreams')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer k-test')
    expect(JSON.parse(init.body as string)).toEqual({ target: { kind: 'environment', environmentId: 'env-1' }, title: 'T', brief: 'B' })
  })

  it('fails on an error status', async () => {
    vi.stubEnv('FACTORY_API_KEY', 'k-test')
    vi.stubEnv('FACTORY_WORKSTREAM_ENVIRONMENT_ID', 'env-1')
    const fetchImpl = vi.fn(async () => Response.json({ detail: 'forbidden' }, { status: 403 }))
    await expect(startWorkstream('T', 'B', fetchImpl as unknown as typeof fetch)).rejects.toThrow()
  })
})
