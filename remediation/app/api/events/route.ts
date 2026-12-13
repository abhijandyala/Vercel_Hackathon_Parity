/**
 * POST /api/events: the signed inbox for Person 1 and Person 2.
 * Body: one Parity event (raw JSON). Auth: `x-parity-signature: sha256=<hex>` over the raw body
 * with the key of the writer the body's `owner` names (1 → P1 key, 2 → P2 key), or, for owner-2
 * events only, Person 2's shared `x-parity-secret` header.
 */
import { handleSignedEvent, SECRET_HEADER, SIGNATURE_HEADER } from '@/lib/store/inbox'
import { liveInboxDeps } from '@/lib/store/inbox-live'

export async function POST(request: Request) {
  const raw = await request.text()
  const result = await handleSignedEvent(
    liveInboxDeps(),
    raw,
    request.headers.get(SIGNATURE_HEADER),
    request.headers.get(SECRET_HEADER),
  )
  return Response.json(result.body, { status: result.status })
}
