/**
 * POST /api/events: the signed inbox for Person 1 and Person 2.
 * Body: one Parity event (raw JSON). Header: `x-parity-signature: sha256=<hex>` over the
 * raw body with the key of the writer the body's `owner` names (1 → P1 key, 2 → P2 key).
 */
import { handleSignedEvent, SIGNATURE_HEADER } from '@/lib/store/inbox'
import { liveInboxDeps } from '@/lib/store/inbox-live'

export async function POST(request: Request) {
  const raw = await request.text()
  const result = await handleSignedEvent(liveInboxDeps(), raw, request.headers.get(SIGNATURE_HEADER))
  return Response.json(result.body, { status: result.status })
}
