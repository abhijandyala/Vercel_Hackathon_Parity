import sampleFixture from '@/fixtures/luma-01.json'
import { eventStore } from '@/lib/store/events'
import { redact } from '@/lib/store/redact'
import { normalizeEvents, type TraceEvent } from './trace'

export type Loaded =
  | { source: 'store'; events: TraceEvent[] }
  | { source: 'sample'; events: TraceEvent[]; from: string }
  | { source: 'unavailable'; events: TraceEvent[]; reason: string }

/**
 * Reads the case's recorded events straight from the event store, redacted exactly as
 * GET /api/cases/[caseId]/events serves them. No HTTP hop: no Deployment Protection 401,
 * and no request built from the incoming Host header.
 */
async function loadFromStore(caseId: string): Promise<Loaded> {
  try {
    const events = redact(await eventStore().list(caseId))
    return { source: 'store', events: normalizeEvents(events, caseId) }
  } catch {
    return { source: 'unavailable', events: [], reason: 'The event store could not be read' }
  }
}

/** Sample mode: Person 1's synthetic fixture (remediation/fixtures/luma-01.json), bundled at build time. */
function loadSample(caseId: string): Loaded {
  return { source: 'sample', events: normalizeEvents(sampleFixture.events, caseId), from: 'fixtures/luma-01.json' }
}

export async function loadCase(caseId: string, sample: boolean): Promise<Loaded> {
  return sample ? loadSample(caseId) : loadFromStore(caseId)
}
