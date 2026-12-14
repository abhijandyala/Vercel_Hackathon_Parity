/**
 * LUMA-01: the synthetic sample case shared by all three PRDs.
 *
 * `luma-01.json` is the file embedded in each PRD PDF (Parity-Example-Handoffs.json),
 * copied byte for byte. Do not edit it: Person 2 and Person 3 replay the same file.
 * Everything in it is fictional.
 */
import handoffs from './luma-01.json'

export const LUMA_01_CASE_ID = 'LUMA-01'
export const LUMA_01_CLASSIFICATION = handoffs.classification
export const LUMA_01_POLICY = handoffs.policy
export const LUMA_01_TEST_INSTRUCTIONS = handoffs.test_instructions

/** The 10 messages, raw: they go through `parseEvent` like any live message. */
export const LUMA_01_EVENTS: readonly Record<string, unknown>[] = handoffs.events

/** A deep copy of one sample message by its number (1-10), to build variants from. */
export function sampleEvent(n: number): Record<string, unknown> {
  const found = LUMA_01_EVENTS.find(
    (e) => e.event_id === `sample-event-${String(n).padStart(2, '0')}`,
  )
  if (!found) {
    throw new Error(`No sample-event-${n}`)
  }

  return structuredClone(found)
}

/** The 10 messages in a given order, by number. */
export function inOrder(...numbers: number[]): Record<string, unknown>[] {
  return numbers.map(sampleEvent)
}
