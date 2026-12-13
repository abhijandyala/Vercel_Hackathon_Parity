/**
 * GET /api/cases/:caseId/events: the case's events in arrival order, redacted.
 * Public sample data (the LUMA store is synthetic); secrets never reach the log, and
 * redaction removes anything that looks like one anyway.
 */
import { eventStore } from '@/lib/store/events'
import { redact } from '@/lib/store/redact'

export async function GET(_request: Request, { params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = await params
  const events = await eventStore().list(caseId)
  return Response.json(
    { case_id: caseId, count: events.length, events: redact(events) },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
