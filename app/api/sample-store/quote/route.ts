import { handleQuote } from '@/lib/store/api'

/** quote_cart: the machine-facing cart quote. Read-only; places no order. */
export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'invalid_request', detail: 'Body is not JSON.' }, { status: 400 })
  }
  const { status, body: payload } = handleQuote(body, new Date())

  return Response.json(payload, { status, headers: { 'Cache-Control': 'no-store' } })
}
