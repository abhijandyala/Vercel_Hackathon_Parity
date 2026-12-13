/**
 * The event feed: where a case's messages come from, behind one interface, so
 * screens never know or care whether they are replaying fixtures or live.
 *
 * - Fixture feed: replays a list at a chosen speed, always badged SAMPLE or RECORDED.
 * - Live feed: a stub until Phase 8, when the transport is agreed with Person 2
 *   and Person 3 (the PRD leaves it open). It reports UNAVAILABLE and never
 *   falls back to fixtures under a LIVE badge.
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
