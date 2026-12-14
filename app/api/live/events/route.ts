/**
 * The browser's only door to the live case. GET merges both teammates' event lists; POST forwards
 * one of the two messages this frontend owns (run.requested, decision.recorded) for the configured
 * case only, so this route can never be used to send anything else with our secrets.
 */
import { parseEvent } from '@/lib/contract/parse'
import { forwardEvent, liveConfig, readCase } from '@/lib/live/upstream'

// Sends wait up to 90 s for the verifier, which shops the store before answering.
export const maxDuration = 120

export async function GET() {
  const cfg = liveConfig()
  if (!cfg.caseId) {
    return Response.json({ configured: false }, { status: 503 })
  }
  const { events, sources } = await readCase(cfg)

  return Response.json(
    { configured: true, case_id: cfg.caseId, events, sources },
    { headers: { 'cache-control': 'no-store' } },
  )
}

const OURS = new Set(['run.requested', 'decision.recorded'])

export async function POST(request: Request) {
  const cfg = liveConfig()
  if (!cfg.caseId) {
    return Response.json({ ok: false, reason: 'not_configured' }, { status: 503 })
  }
  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    return Response.json({ ok: false, reason: 'not_json' }, { status: 400 })
  }
  const parsed = parseEvent(raw)
  if (!parsed.ok) {
    return Response.json({ ok: false, reason: parsed.reason }, { status: 400 })
  }
  const event = parsed.event
  if (!OURS.has(event.kind) || event.owner !== 1) {
    return Response.json({ ok: false, reason: 'not_ours' }, { status: 403 })
  }
  if (event.case_id !== cfg.caseId) {
    return Response.json({ ok: false, reason: 'other_case' }, { status: 403 })
  }
  // Forward the message as received (parsing may drop unknown fields such as thread_ref).
  const sent = await forwardEvent(raw, cfg)
  // Person 3 must accept it; the verifier may still be shopping (pending is fine).
  const ok =
    sent.repairs === 'ok' && sent.verifier !== 'unconfigured' && !sent.verifier.startsWith('error')

  return Response.json(
    { ok, event_id: event.event_id, sent, reason: ok ? undefined : 'not_delivered' },
    { status: ok ? 200 : 502 },
  )
}
