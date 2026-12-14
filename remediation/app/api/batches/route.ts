/**
 * POST /api/batches: a verifier reports several defects in one store at once. The service starts
 * one Factory Workstream for the batch (its orchestrator gives each defect its own agent and draft
 * PR), with no human prompting. Auth: Person 2's shared `x-parity-secret`.
 * Exactly once per batch_id: a write-once claim in Blob comes first, so a retried or duplicated
 * delivery returns the workstream that is already running instead of starting a second one.
 */
import { parseBatch, renderBatchBrief, workstreamTitle } from '@/lib/domain/batch'
import { getArtifactText, putArtifact } from '@/lib/integrations/blob'
import { startWorkstream } from '@/lib/integrations/factory-workstreams'
import { SECRET_HEADER, verifySharedSecret } from '@/lib/integrations/person2'

export async function POST(request: Request) {
  if (!verifySharedSecret(request.headers.get(SECRET_HEADER))) {
    return Response.json({ error: 'unauthorized' }, { status: 403 })
  }
  let input: unknown
  try {
    input = JSON.parse(await request.text())
  } catch {
    return Response.json({ error: 'invalid JSON' }, { status: 400 })
  }
  const parsed = parseBatch(input)
  if (!parsed.ok) return Response.json({ error: 'invalid batch', reason: parsed.reason }, { status: 422 })
  const { batch } = parsed

  const base = `batches/${batch.batch_id}`
  const claim = await putArtifact(`${base}/batch.json`, JSON.stringify(batch), 'application/json')
  if (claim.existed) {
    const started = await getArtifactText(`${base}/workstream.json`)
    return Response.json({ outcome: 'duplicate', batch_id: batch.batch_id, workstream: started ? JSON.parse(started) : null }, { status: 200 })
  }

  const workstream = await startWorkstream(workstreamTitle(batch), renderBatchBrief(batch))
  const record = { ...workstream, started_at: new Date().toISOString(), findings: batch.findings.map((f) => f.id) }
  await putArtifact(`${base}/workstream.json`, JSON.stringify(record), 'application/json')
  return Response.json({ outcome: 'started', batch_id: batch.batch_id, workstream: record }, { status: 201 })
}
