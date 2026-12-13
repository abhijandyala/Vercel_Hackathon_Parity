/**
 * Durable, append-only event log per case.
 *
 * One JSON object per event at `cases/<case>/events/<seq>-<event_id>.json`, written
 * once (private Blob, or memory without Blob credentials). `seq` is the arrival
 * order, zero-padded so pathnames sort; two writers racing for one seq both land
 * (their event ids differ), and ties sort by event id. Dedupe is by `event_id`.
 */
import type { ParityEvent } from '@/lib/domain/contract'
import { objectStore, type ObjectStore } from './blobio'

const SEQ_WIDTH = 6

const safe = (part: string) => encodeURIComponent(part)

export const caseEventsPrefix = (caseId: string) => `cases/${safe(caseId)}/events/`

function eventIdOfPath(path: string): string | null {
  const name = path.slice(path.lastIndexOf('/') + 1)
  const match = /^\d+-(.+)\.json$/.exec(name)
  return match ? decodeURIComponent(match[1]) : null
}

export type AppendResult = { appended: boolean; seq: number | null }

export interface EventStore {
  append(event: ParityEvent): Promise<AppendResult>
  has(caseId: string, eventId: string): Promise<boolean>
  list(caseId: string): Promise<ParityEvent[]>
}

export function createEventStore(objects: ObjectStore): EventStore {
  async function paths(caseId: string) {
    return objects.list(caseEventsPrefix(caseId))
  }

  return {
    async has(caseId, eventId) {
      return (await paths(caseId)).some((p) => eventIdOfPath(p) === eventId)
    },

    async append(event) {
      const existing = await paths(event.case_id)
      if (existing.some((p) => eventIdOfPath(p) === event.event_id)) {
        return { appended: false, seq: null }
      }
      const seq = existing.length + 1
      const path = `${caseEventsPrefix(event.case_id)}${String(seq).padStart(SEQ_WIDTH, '0')}-${safe(event.event_id)}.json`
      const outcome = await objects.putOnce(path, JSON.stringify(event), 'application/json')
      return outcome === 'written' ? { appended: true, seq } : { appended: false, seq: null }
    },

    async list(caseId) {
      const all = await paths(caseId)
      const seen = new Set<string>()
      const events: ParityEvent[] = []
      for (const path of all) {
        const id = eventIdOfPath(path)
        if (!id || seen.has(id)) continue
        const stored = await objects.read(path)
        if (!stored) continue
        seen.add(id)
        events.push(JSON.parse(stored.body) as ParityEvent)
      }
      return events
    },
  }
}

let cached: EventStore | undefined

/** The process-wide event store over {@link objectStore}. */
export function eventStore(): EventStore {
  cached ??= createEventStore(objectStore())
  return cached
}
