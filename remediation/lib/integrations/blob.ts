/**
 * Evidence and patch artifacts in a private Vercel Blob store (@vercel/blob 2.9, types read from
 * node_modules/@vercel/blob/dist/index.d.ts). Write-once: `allowOverwrite: false`, no random suffix,
 * so a path names one artifact forever. Reads go through `get(..., { access: 'private' })` and are
 * served by our own authorized route, never by a public URL. Auth: `BLOB_READ_WRITE_TOKEN`.
 */
import { get, head, list, put } from '@vercel/blob'

type PutBody = Parameters<typeof put>[1]

export type StoredArtifact = { pathname: string; url: string; existed: boolean }

/**
 * Stores `body` at `path` once. If something is already there (a retried step), returns it as
 * `existed: true` instead of overwriting.
 */
export async function putArtifact(path: string, body: PutBody, contentType?: string): Promise<StoredArtifact> {
  try {
    const r = await put(path, body, {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: false,
      ...(contentType ? { contentType } : {}),
    })
    return { pathname: r.pathname, url: r.url, existed: false }
  } catch (error) {
    // The put failed: if the path already holds a blob, this was a retry of a write that landed.
    const existing = await head(path).catch(() => null)
    if (existing) return { pathname: existing.pathname, url: existing.url, existed: true }
    throw error
  }
}

/**
 * @vercel/blob's get() puts a pathname into the blob URL as-is (constructBlobUrl in
 * node_modules/@vercel/blob/dist/chunk-*.js), and the server decodes it once. put()/head() send the
 * pathname through URLSearchParams, so a stored pathname containing "%" (e.g. an encoded ":") needs
 * one more level of escaping on read, or get() answers 404.
 */
export const blobUrlPath = (path: string) => path.split('/').map(encodeURIComponent).join('/')

export type ArtifactRead = { stream: ReadableStream<Uint8Array>; contentType: string; size: number }

/** The artifact's bytes for an authorized route to stream back, or null when there's none. */
export async function getArtifact(path: string): Promise<ArtifactRead | null> {
  const r = await get(blobUrlPath(path), { access: 'private' })
  if (!r || r.statusCode !== 200) return null
  return { stream: r.stream, contentType: r.blob.contentType, size: r.blob.size }
}

/** The artifact as text, read from origin (`useCache: false`), or null when there's none. */
export async function getArtifactText(path: string): Promise<string | null> {
  const r = await get(blobUrlPath(path), { access: 'private', useCache: false })
  if (!r || r.statusCode !== 200) return null
  return new Response(r.stream).text()
}

export type ListedArtifact = { pathname: string; url: string; size: number; uploadedAt: Date }

/** Every blob under `prefix`, all pages, sorted by pathname (so zero-padded sequence numbers sort in order). */
export async function listArtifacts(prefix: string): Promise<ListedArtifact[]> {
  const out: ListedArtifact[] = []
  let cursor: string | undefined
  do {
    const page = await list({ prefix, limit: 1000, ...(cursor ? { cursor } : {}) })
    for (const b of page.blobs) out.push({ pathname: b.pathname, url: b.url, size: b.size, uploadedAt: b.uploadedAt })
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)
  return out.sort((a, b) => (a.pathname < b.pathname ? -1 : a.pathname > b.pathname ? 1 : 0))
}
