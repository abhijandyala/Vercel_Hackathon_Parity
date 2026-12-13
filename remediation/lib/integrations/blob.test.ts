import { beforeEach, describe, expect, it, vi } from 'vitest'

const blob = vi.hoisted(() => ({ put: vi.fn(), head: vi.fn(), get: vi.fn(), list: vi.fn() }))
vi.mock('@vercel/blob', () => blob)

const { getArtifact, getArtifactText, listArtifacts, putArtifact } = await import('./blob')

beforeEach(() => vi.clearAllMocks())

describe('blob', () => {
  it('puts private, write-once, at the exact path', async () => {
    blob.put.mockResolvedValue({ pathname: 'cases/L/1/diff.txt', url: 'https://s.private.blob/x' })
    expect(await putArtifact('cases/L/1/diff.txt', 'd', 'text/plain')).toEqual({ pathname: 'cases/L/1/diff.txt', url: 'https://s.private.blob/x', existed: false })
    expect(blob.put).toHaveBeenCalledWith('cases/L/1/diff.txt', 'd', { access: 'private', addRandomSuffix: false, allowOverwrite: false, contentType: 'text/plain' })
  })

  it('returns the existing blob when the path is taken', async () => {
    blob.put.mockRejectedValue(new Error('exists'))
    blob.head.mockResolvedValue({ pathname: 'p', url: 'u' })
    expect(await putArtifact('p', 'd')).toEqual({ pathname: 'p', url: 'u', existed: true })
  })

  it('rethrows when the put failed and nothing is there', async () => {
    blob.put.mockRejectedValue(new Error('store down'))
    blob.head.mockRejectedValue(new Error('not found'))
    await expect(putArtifact('p', 'd')).rejects.toThrow('store down')
  })

  it('reads private, null when missing', async () => {
    blob.get.mockResolvedValueOnce(null)
    expect(await getArtifact('nope')).toBeNull()
    const stream = new ReadableStream()
    blob.get.mockResolvedValueOnce({ statusCode: 200, stream, blob: { contentType: 'text/plain', size: 3 } })
    expect(await getArtifact('p')).toEqual({ stream, contentType: 'text/plain', size: 3 })
    expect(blob.get).toHaveBeenLastCalledWith('p', { access: 'private' })
  })

  it('escapes stored pathnames that contain % once more for get (owner-3 event ids)', async () => {
    const stream = new Response('abc').body
    blob.get.mockResolvedValueOnce({ statusCode: 200, stream, blob: { contentType: 'application/json', size: 3 } })
    await getArtifact('cases/TEST-02/events/000004-p3%3ATEST-02%3AA1%3Arepair.claimed.json')
    expect(blob.get).toHaveBeenLastCalledWith('cases/TEST-02/events/000004-p3%253ATEST-02%253AA1%253Arepair.claimed.json', { access: 'private' })
  })
})

describe('blob listing and text', () => {
  it('lists every page under a prefix, sorted by pathname', async () => {
    const at = new Date(0)
    blob.list
      .mockResolvedValueOnce({ blobs: [{ pathname: 'cases/L/events/0002-b.json', url: 'u2', size: 1, uploadedAt: at }], hasMore: true, cursor: 'c1' })
      .mockResolvedValueOnce({ blobs: [{ pathname: 'cases/L/events/0001-a.json', url: 'u1', size: 1, uploadedAt: at }], hasMore: false })
    const all = await listArtifacts('cases/L/events/')
    expect(all.map((b) => b.pathname)).toEqual(['cases/L/events/0001-a.json', 'cases/L/events/0002-b.json'])
    expect(blob.list).toHaveBeenNthCalledWith(2, { prefix: 'cases/L/events/', limit: 1000, cursor: 'c1' })
  })

  it('reads text from origin', async () => {
    blob.get.mockResolvedValueOnce({ statusCode: 200, stream: new Response('{"a":1}').body, blob: { contentType: 'application/json', size: 7 } })
    expect(await getArtifactText('p.json')).toBe('{"a":1}')
    expect(blob.get).toHaveBeenLastCalledWith('p.json', { access: 'private', useCache: false })
  })
})
