import { afterEach, describe, expect, test, vi } from 'vitest'

import { emptyCase, reduceAll, reduceCase } from '@/lib/case/reducer'
import { currentRequest, runById } from '@/lib/case/selectors'
import { LUMA_01_CASE_ID, LUMA_01_EVENTS, sampleEvent } from '@/fixtures/luma-01'

import { FeedUnavailableError, createFixtureFeed, createLiveFeedStub } from './feed'
import { buildDecisionRecorded, buildRunRequested } from './outbound'

const requestData = (sampleEvent(1) as { data: Parameters<typeof buildRunRequested>[0]['data'] })
  .data

afterEach(() => {
  vi.useRealTimers()
})

describe('fixture feed', () => {
  test('delivers every message at once by default, badged SAMPLE', () => {
    const feed = createFixtureFeed(LUMA_01_EVENTS)
    const got: unknown[] = []
    feed.subscribe((m) => got.push(m))

    expect(got).toHaveLength(10)
    expect(feed.provenance()).toEqual({ kind: 'sample' })
    expect(feed.status()).toBe('connected')
  })

  test('replays at a chosen speed and stops when unsubscribed', () => {
    vi.useFakeTimers()
    const feed = createFixtureFeed(LUMA_01_EVENTS, {
      intervalMs: 500,
      provenance: { kind: 'recorded', at: '20:09 UTC', revision: 'P1' },
    })
    const got: unknown[] = []
    const stop = feed.subscribe((m) => got.push(m))

    vi.advanceTimersByTime(1500)
    expect(got).toHaveLength(3)
    stop()
    vi.advanceTimersByTime(10_000)
    expect(got).toHaveLength(3)
    expect(feed.provenance()).toMatchObject({ kind: 'recorded', revision: 'P1' })
  })

  test('a sent run.requested is echoed once, however many times it is sent', async () => {
    const feed = createFixtureFeed([])
    let state = emptyCase(LUMA_01_CASE_ID)
    feed.subscribe((m) => {
      state = reduceCase(state, m)
    })

    const message = buildRunRequested({
      caseId: LUMA_01_CASE_ID,
      runId: 'R9',
      idempotencyKey: 'form-1',
      at: '2026-12-13T21:00:00Z',
      data: requestData,
    })
    await feed.send(message)
    await feed.send(message) // double click
    await feed.send(
      buildRunRequested({
        caseId: LUMA_01_CASE_ID,
        runId: 'R9',
        idempotencyKey: 'form-1',
        at: '2026-12-13T21:00:05Z',
        data: requestData,
      }),
    ) // retry after a timeout

    expect(state.events).toHaveLength(1)
    expect(currentRequest(state)?.run_id).toBe('R9')
    expect(runById(state, 'R9')).toHaveLength(1)
  })

  test('a reconnect snapshot restores the latest state and cannot roll it back', async () => {
    const feed = createFixtureFeed(LUMA_01_EVENTS)
    const live = reduceAll(emptyCase(LUMA_01_CASE_ID), LUMA_01_EVENTS)
    const resynced = reduceAll(live, await feed.snapshot())

    expect(resynced).toBe(live)
  })
})

describe('outbound messages', () => {
  test('the same intent always gets the same event_id', () => {
    const a = buildRunRequested({
      caseId: 'LUMA-01',
      runId: 'R5',
      idempotencyKey: 'k',
      data: requestData,
    })
    const b = buildRunRequested({
      caseId: 'LUMA-01',
      runId: 'R5',
      idempotencyKey: 'k',
      data: requestData,
    })
    expect(a.event_id).toBe(b.event_id)
    expect(a.at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/)
  })

  test('an invalid message is refused before it is sent', () => {
    expect(() =>
      buildDecisionRecorded({
        caseId: 'LUMA-01',
        runId: 'R3',
        idempotencyKey: 'k',
        data: {
          reviewer: '',
          attempt: 'A2',
          preview_revision: 'P1',
          decision: 'approve_for_release_review',
          production_changed: false,
        },
      }),
    ).toThrow(/invalid decision.recorded/)
  })
})

describe('live feed stub', () => {
  test('is honestly unavailable and never falls back to fixtures', async () => {
    const feed = createLiveFeedStub()
    const statuses: string[] = []
    const got: unknown[] = []
    feed.subscribe(
      (m) => got.push(m),
      (s) => statuses.push(s),
    )

    expect(statuses).toEqual(['unavailable'])
    expect(got).toEqual([])
    expect(feed.provenance()).toEqual({ kind: 'unavailable' })
    await expect(feed.snapshot()).rejects.toBeInstanceOf(FeedUnavailableError)
    expect(await feed.send(sampleEvent(10) as never)).toEqual({ ok: false, reason: 'unavailable' })
  })
})
