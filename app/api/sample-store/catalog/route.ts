import { catalogFeed } from '@/lib/store/api'

/** The public, text-only catalog feed. Static. */
export function GET() {
  return Response.json(catalogFeed())
}
