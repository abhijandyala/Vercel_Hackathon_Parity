/** Shared helpers for domain tests (not imported by production code). */
import sample from '@/fixtures/luma-01.json'
import { parseEvent, type EventOf, type Kind, type ParityEvent } from './contract'
import { caseStatus, type CaseState } from './state'

export function sampleEvents(): ParityEvent[] {
  return sample.events.map((raw) => {
    const r = parseEvent(raw)
    if (!r.ok) throw new Error(`sample ${String((raw as { event_id?: string }).event_id)} failed: ${r.reason} ${r.detail ?? ''}`)
    return r.event
  })
}

/** The 10 sample events by name. */
export function named() {
  const [runRequested, runChecked, issue, claimA1, previewP0, retestP0, claimA2, previewP1, retestP1, decision] = sampleEvents()
  return {
    runRequested,
    runChecked,
    issue: issue as EventOf<'issue.opened'>,
    claimA1: claimA1 as EventOf<'repair.claimed'>,
    previewP0: previewP0 as EventOf<'preview.ready'>,
    retestP0: retestP0 as EventOf<'retest.checked'>,
    claimA2: claimA2 as EventOf<'repair.claimed'>,
    previewP1: previewP1 as EventOf<'preview.ready'>,
    retestP1: retestP1 as EventOf<'retest.checked'>,
    decision: decision as EventOf<'decision.recorded'>,
  }
}

/** Deep-cloned event with overrides on the envelope and/or data. */
export function variant<K extends Kind>(
  e: EventOf<K>,
  envelope: Partial<Omit<EventOf<K>, 'data'>>,
  data: Record<string, unknown> = {},
): EventOf<K> {
  const copy = structuredClone(e)
  return { ...copy, ...envelope, data: { ...copy.data, ...data } } as EventOf<K>
}

/** Order-independent view of a case, for comparing replays. */
export function project(s: CaseState) {
  return {
    status: caseStatus(s),
    current_attempt: s.current_attempt,
    attempts: s.attempts.map((a) => ({
      attempt: a.attempt,
      preview_revision: a.preview_revision,
      status: a.status,
      claimed: Boolean(a.claim),
      preview: a.preview?.preview_revision,
      retired: Boolean(a.preview?.retired),
      verdict: a.verdict ? { event_id: a.verdict.event_id, status: a.verdict.status, complete: a.verdict.complete } : undefined,
    })),
    review: s.review,
    decision: s.decision ? { event_id: s.decision.event_id, outcome: s.decision.outcome } : undefined,
    decisions: s.decisions.map((d) => `${d.event_id}:${d.outcome}:${d.reason_code ?? ''}`).sort(),
    quarantine: s.quarantine.map((e) => e.event_id).sort(),
    escalated: s.escalated,
    seen: Object.keys(s.seen).sort(),
  }
}

/** Deterministic PRNG (mulberry32) for reproducible permutations. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(items: T[], rand: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
