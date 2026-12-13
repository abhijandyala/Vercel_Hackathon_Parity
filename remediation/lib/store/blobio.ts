/**
 * Private, write-once object storage for the event log and artifacts.
 *
 * Vercel Blob (private store, through lib/integrations/blob) when credentials exist: `BLOB_READ_WRITE_TOKEN`, or on
 * Vercel the OIDC pair (`VERCEL_OIDC_TOKEN` + `BLOB_STORE_ID`). Otherwise an in-memory
 * map on `globalThis`, for `next dev` without a store and for tests. Never logs
 * contents or credentials.
 */
import { getArtifact, listArtifacts, putArtifact } from '@/lib/integrations/blob'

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
    const r = await putArtifact(path, body, contentType)
    return r.existed ? 'exists' : 'written'
  }

  async list(prefix: string): Promise<string[]> {
    return (await listArtifacts(prefix)).map((b) => b.pathname).sort()
  }

  async read(path: string) {
    const r = await getArtifact(path)
    if (!r) return null
    return { body: await new Response(r.stream).text(), contentType: r.contentType || 'application/octet-stream' }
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
