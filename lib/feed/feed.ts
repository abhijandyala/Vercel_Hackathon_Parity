/**
 * The event feed: where a case's messages come from, behind one interface, so
 * screens never know or care whether they are replaying fixtures or live.
 *
 * - Fixture feed: replays a list at a chosen speed, always badged SAMPLE or RECORDED.
 * - Live feed: polls our own /api/live/events route, which merges Person 2's and
 *   Person 3's event lists server-side (secrets never reach the browser). When the
 *   deployment has no live case set up it reports UNAVAILABLE and never falls back
 *   to fixtures under a LIVE badge.
 *
 * Outbound, the frontend writes only run.requested and decision.recorded.
 */
import { parseEvent } from '@/lib/contract/parse'
import type { DecisionRecorded, RunRequested } from '@/lib/contract/schemas'
import type { Provenance } from '@/lib/design/status'

export type FeedStatus = 'connected' | 'reconnecting' | 'unavailable'

export type SendResult = { ok: true; event_id: string } | { ok: false; reason: string }

export interface EventFeed {
  readonly kind: 'fixture' | 'live'
  provenance(): Provenance
  status(): FeedStatus
  /** Starts delivery; returns a function that stops it. */
  subscribe(onMessage: (raw: unknown) => void, onStatus?: (status: FeedStatus) => void): () => void
  /** The authoritative list of messages for the case, for a reconnect. */
  snapshot(): Promise<readonly unknown[]>
  /** Sends a message this frontend owns. Sending the same message twice is harmless. */
  send(message: RunRequested | DecisionRecorded): Promise<SendResult>
}

export class FeedUnavailableError extends Error {
  constructor() {
    super('The live feed is not connected yet (Phase 8).')
    this.name = 'FeedUnavailableError'
  }
}

export type FixtureFeedOptions = {
  /** Delay between messages in ms; 0 delivers them all at once. */
  intervalMs?: number
  /** Badge to show. Default SAMPLE; a replay of a real run passes its time and revision. */
  provenance?: Extract<Provenance, { kind: 'sample' } | { kind: 'recorded' }>
}

export function createFixtureFeed(
  messages: readonly unknown[],
  { intervalMs = 0, provenance = { kind: 'sample' } }: FixtureFeedOptions = {},
): EventFeed {
  // Messages this frontend sent, echoed back as the fixture's "server" would.
  const sent: unknown[] = []
  const listeners = new Set<(raw: unknown) => void>()

  return {
    kind: 'fixture',
    provenance: () => provenance,
    status: () => 'connected',
    subscribe(onMessage, onStatus) {
      listeners.add(onMessage)
      onStatus?.('connected')
      const timers: ReturnType<typeof setTimeout>[] = []
      if (intervalMs <= 0) {
        messages.forEach(onMessage)
      } else {
        messages.forEach((m, i) =>
          timers.push(setTimeout(() => onMessage(m), intervalMs * (i + 1))),
        )
      }

      return () => {
        listeners.delete(onMessage)
        timers.forEach(clearTimeout)
      }
    },
    snapshot: async () => [...messages, ...sent],
    async send(message) {
      const parsed = parseEvent(message)
      if (!parsed.ok) {
        return { ok: false, reason: parsed.reason }
      }
      sent.push(message)
      listeners.forEach((listener) => listener(message))

      return { ok: true, event_id: message.event_id }
    },
  }
}

/** The live feed until Phase 8: honest about being unavailable. */
export function createLiveFeedStub(): EventFeed {
  return {
    kind: 'live',
    provenance: () => ({ kind: 'unavailable' }),
    status: () => 'unavailable',
    subscribe(_onMessage, onStatus) {
      onStatus?.('unavailable')

      return () => {}
    },
    snapshot: async () => {
      throw new FeedUnavailableError()
    },
    send: async () => ({ ok: false, reason: 'unavailable' }),
  }
}

export type LiveFeedOptions = {
  /** Our own route; it holds the secrets and talks to both teammates' services. */
  url?: string
  /** Poll interval while a case is open (the guide asks for 5 to 10 s). */
  intervalMs?: number
  fetchImpl?: typeof fetch
}

type LiveBody = { configured?: boolean; events?: unknown[] }

/**
 * The live case: polls our route, hands every event to the reducer (which ignores duplicates),
 * and sends our two messages through the same route. Shared by every subscriber.
 */
export function createLiveFeed({
  url = '/api/live/events',
  intervalMs = 5_000,
  fetchImpl = (...args) => fetch(...args),
}: LiveFeedOptions = {}): EventFeed {
  let status: FeedStatus = 'reconnecting'
  let everConnected = false
  const listeners = new Set<(raw: unknown) => void>()
  const statusListeners = new Set<(status: FeedStatus) => void>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopped = true

  const setStatus = (next: FeedStatus) => {
    if (next !== status) {
      status = next
      statusListeners.forEach((l) => l(next))
    }
  }

  async function read(): Promise<LiveBody | 'off' | 'down'> {
    try {
      const res = await fetchImpl(url, { cache: 'no-store' })
      if (res.status === 503) {
        return 'off'
      }
      if (!res.ok) {
        return 'down'
      }

      return (await res.json()) as LiveBody
    } catch {
      return 'down'
    }
  }

  async function poll() {
    const body = await read()
    if (stopped) {
      return
    }
    if (body === 'off') {
      // No live case set up for this deployment: stop asking.
      setStatus('unavailable')
      return
    }
    if (body === 'down') {
      setStatus(everConnected ? 'reconnecting' : 'unavailable')
    } else {
      everConnected = true
      setStatus('connected')
      for (const e of body.events ?? []) {
        listeners.forEach((l) => l(e))
      }
    }
    timer = setTimeout(poll, intervalMs)
  }

  return {
    kind: 'live',
    provenance: () => (status === 'unavailable' ? { kind: 'unavailable' } : { kind: 'live' }),
    status: () => status,
    subscribe(onMessage, onStatus) {
      listeners.add(onMessage)
      if (onStatus) {
        statusListeners.add(onStatus)
        onStatus(status)
      }
      if (stopped) {
        stopped = false
        void poll()
      }

      return () => {
        listeners.delete(onMessage)
        if (onStatus) {
          statusListeners.delete(onStatus)
        }
        if (listeners.size === 0) {
          stopped = true
          clearTimeout(timer)
        }
      }
    },
    async snapshot() {
      const body = await read()
      if (body === 'off' || body === 'down') {
        throw new FeedUnavailableError()
      }

      return body.events ?? []
    },
    async send(message) {
      const parsed = parseEvent(message)
      if (!parsed.ok) {
        return { ok: false, reason: parsed.reason }
      }
      try {
        const res = await fetchImpl(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(message),
        })
        const body = (await res.json().catch(() => ({}))) as { ok?: boolean; reason?: string }
        if (!res.ok || !body.ok) {
          return { ok: false, reason: body.reason ?? `http_${res.status}` }
        }
      } catch {
        return { ok: false, reason: 'unreachable' }
      }
      // Show it at once; the next poll brings the services' copy, which the reducer ignores.
      listeners.forEach((l) => l(message))

      return { ok: true, event_id: message.event_id }
    },
  }
}
