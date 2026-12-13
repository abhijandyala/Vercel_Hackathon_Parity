/**
 * Private, write-once object storage for the event log and artifacts.
 *
 * Vercel Blob (private store) when credentials exist: `BLOB_READ_WRITE_TOKEN`, or on
 * Vercel the OIDC pair (`VERCEL_OIDC_TOKEN` + `BLOB_STORE_ID`). Otherwise an in-memory
 * map on `globalThis`, for `next dev` without a store and for tests. Never logs
 * contents or credentials.
 */
import { get, head, list, put } from '@vercel/blob'

export type PutOutcome = 'written' | 'exists'

export interface ObjectStore {
  readonly kind: 'blob' | 'memory'
  /** Writes once. A second write to the same path is refused and reported as `exists`. */
  putOnce(path: string, body: string, contentType: string): Promise<PutOutcome>
  /** Pathnames under a prefix, sorted ascending. */
  list(prefix: string): Promise<string[]>
  /** The object's text and type, or null when absent. */
  read(path: string): Promise<{ body: string; contentType: string } | null>
}

export function hasBlobCredentials(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.BLOB_READ_WRITE_TOKEN || (env.BLOB_STORE_ID && env.VERCEL_OIDC_TOKEN))
}

class MemoryStore implements ObjectStore {
  readonly kind = 'memory' as const
  constructor(private readonly objects: Map<string, { body: string; contentType: string }>) {}

  async putOnce(path: string, body: string, contentType: string): Promise<PutOutcome> {
    if (this.objects.has(path)) return 'exists'
    this.objects.set(path, { body, contentType })
    return 'written'
  }

  async list(prefix: string): Promise<string[]> {
    return [...this.objects.keys()].filter((k) => k.startsWith(prefix)).sort()
  }

  async read(path: string) {
    return this.objects.get(path) ?? null
  }
}

class BlobStore implements ObjectStore {
  readonly kind = 'blob' as const

  async putOnce(path: string, body: string, contentType: string): Promise<PutOutcome> {
    try {
      await put(path, body, {
        access: 'private',
        addRandomSuffix: false,
        allowOverwrite: false,
        contentType,
      })
      return 'written'
    } catch (error) {
      // Overwrite refused (or a lost response after a successful write): check presence.
      const existing = await head(path).catch(() => null)
      if (existing) return 'exists'
      throw error
    }
  }

  async list(prefix: string): Promise<string[]> {
    const paths: string[] = []
    let cursor: string | undefined
    do {
      const page = await list({ prefix, cursor, limit: 1000 })
      for (const b of page.blobs) paths.push(b.pathname)
      cursor = page.hasMore ? page.cursor : undefined
    } while (cursor)
    return paths.sort()
  }

  async read(path: string) {
    const result = await get(path, { access: 'private' })
    if (!result || result.statusCode !== 200 || !result.stream) return null
    const body = await new Response(result.stream).text()
    return { body, contentType: result.blob.contentType ?? 'application/octet-stream' }
  }
}

const globalKey = Symbol.for('parity.memory-objects')
type WithObjects = typeof globalThis & { [globalKey]?: Map<string, { body: string; contentType: string }> }

/** A fresh in-memory store (tests). */
export function memoryStore(): ObjectStore {
  return new MemoryStore(new Map())
}

let cached: ObjectStore | undefined

/** The process-wide store: Blob when configured, else a shared in-memory map. */
export function objectStore(): ObjectStore {
  if (cached) return cached
  if (hasBlobCredentials()) {
    cached = new BlobStore()
  } else {
    const g = globalThis as WithObjects
    g[globalKey] ??= new Map()
    cached = new MemoryStore(g[globalKey])
  }
  return cached
}
