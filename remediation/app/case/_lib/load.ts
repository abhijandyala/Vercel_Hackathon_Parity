import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { headers } from 'next/headers'
import bundledSample from './sample-luma-01.json'
import { normalizeEvents, type TraceEvent } from './trace'

export type Loaded =
  | { source: 'api'; events: TraceEvent[] }
  | { source: 'sample'; events: TraceEvent[]; from: string }
  | { source: 'unavailable'; events: TraceEvent[]; reason: string }

/** Reads the case's recorded events from this app's own events API, never cached. */
async function loadFromApi(caseId: string): Promise<Loaded> {
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  if (!host) return { source: 'unavailable', events: [], reason: 'Request host unknown' }
  const local = host.startsWith('localhost') || host.startsWith('127.0.0.1')
  const proto = h.get('x-forwarded-proto') ?? (local ? 'http' : 'https')
  const url = `${proto}://${host}/api/cases/${encodeURIComponent(caseId)}/events`
  try {
    const res = await fetch(url, { cache: 'no-store', headers: { accept: 'application/json' } })
    if (!res.ok) return { source: 'unavailable', events: [], reason: `Events API answered HTTP ${res.status}` }
    const body: unknown = await res.json()
    return { source: 'api', events: normalizeEvents(body, caseId) }
  } catch {
    return { source: 'unavailable', events: [], reason: 'Events API unreachable' }
  }
}

/**
 * Sample mode: Person 1's synthetic fixture. Prefers remediation/fixtures/luma-01.json when it
 * exists; otherwise uses the copy bundled with this page (origin/person-1 fixtures/luma-01.json).
 */
async function loadSample(caseId: string): Promise<Loaded> {
  let raw: unknown = bundledSample
  let from = 'bundled copy of Person 1 fixtures/luma-01.json'
  try {
    const text = await readFile(path.join(process.cwd(), 'fixtures', 'luma-01.json'), 'utf8')
    raw = JSON.parse(text)
    from = 'fixtures/luma-01.json'
  } catch {
    // Not present: keep the bundled copy.
  }
  const events = normalizeEvents((raw as { events?: unknown }).events ?? raw, caseId)
  return { source: 'sample', events, from }
}

export function loadCase(caseId: string, sample: boolean): Promise<Loaded> {
  return sample ? loadSample(caseId) : loadFromApi(caseId)
}
