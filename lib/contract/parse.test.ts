import { describe, expect, test } from 'vitest'

import handoffs from '@/fixtures/luma-01.json'

import { parseEvent } from './parse'

const events = handoffs.events as Record<string, unknown>[]
const first = events[0]!

describe('shared message contract', () => {
  test('all 10 sample messages from the PRD parse', () => {
    expect(events).toHaveLength(10)
    for (const raw of events) {
      const result = parseEvent(raw)
      expect(result, JSON.stringify(result)).toMatchObject({ ok: true })
    }
  })

  test('kinds and owners match the team agreement', () => {
    const pairs = events.map((e) => `${e.kind}:${e.owner}`)
    expect(new Set(pairs)).toEqual(
      new Set([
        'run.requested:1',
        'run.checked:2',
        'issue.opened:2',
        'repair.claimed:3',
        'preview.ready:3',
        'retest.checked:2',
        'decision.recorded:1',
      ]),
    )
  })

  test('an unknown major version is rejected; a newer minor version is accepted', () => {
    expect(parseEvent({ ...first, version: '2.0' })).toMatchObject({
      ok: false,
      reason: 'unknown_major_version',
      event_id: 'sample-event-01',
    })
    expect(parseEvent({ ...first, version: '1.3' })).toMatchObject({ ok: true })
  })

  test('missing identity is rejected', () => {
    for (const key of ['case_id', 'event_id', 'run_id', 'at', 'version']) {
      const copy = { ...first }
      delete copy[key]
      expect(parseEvent(copy)).toMatchObject({ ok: false, reason: 'missing_identity' })
    }
  })

  test('a kind sent by the wrong owner is rejected', () => {
    expect(parseEvent({ ...first, owner: 2 })).toMatchObject({
      ok: false,
      reason: 'owner_mismatch',
    })
  })

  test('an unknown kind and malformed data are rejected, never thrown', () => {
    expect(parseEvent({ ...first, kind: 'run.exploded' })).toMatchObject({
      ok: false,
      reason: 'unknown_kind',
    })
    expect(
      parseEvent({ ...first, data: { ...(first.data as object), quantity: 0 } }),
    ).toMatchObject({ ok: false, reason: 'invalid_data' })
    expect(parseEvent(null)).toMatchObject({ ok: false, reason: 'not_an_object' })
    expect(parseEvent('hello')).toMatchObject({ ok: false, reason: 'not_an_object' })
  })

  test('money stays in integer cents', () => {
    const checked = events[1]!
    const bad = structuredClone(checked) as {
      data: { observed: { new: { browser: { line_cents: number } } } }
    }
    bad.data.observed.new.browser.line_cents = 31.99
    expect(parseEvent(bad)).toMatchObject({ ok: false, reason: 'invalid_data' })
  })

  test('extra fields from a newer minor version pass through untouched', () => {
    const result = parseEvent({
      ...first,
      version: '1.1',
      data: { ...(first.data as object), locale: 'en-US' },
    })
    expect(result.ok && (result.event.data as Record<string, unknown>).locale).toBe('en-US')
  })
})
