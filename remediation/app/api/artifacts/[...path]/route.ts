/**
 * GET /api/artifacts/<tenant>/<case>/<attempt>/<file>: stored repair artifacts (diffs,
 * PR JSON). Only the public sample tenant is served; any other tenant, a traversal
 * attempt or a missing object answers 404 without saying which.
 */
import { objectStore } from '@/lib/store/blobio'
import { ARTIFACT_TENANT } from '@/lib/store/artifacts'

const notFound = () => new Response('Not found', { status: 404 })

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params
  if (path.length < 2 || path[0] !== ARTIFACT_TENANT) return notFound()
  if (path.some((p) => p === '' || p === '.' || p === '..' || p.includes('\\'))) return notFound()
  const stored = await objectStore().read(`artifacts/${path.map(encodeURIComponent).join('/')}`)
  if (!stored) return notFound()
  return new Response(stored.body, {
    headers: {
      'Content-Type': stored.contentType,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-cache',
    },
  })
}
