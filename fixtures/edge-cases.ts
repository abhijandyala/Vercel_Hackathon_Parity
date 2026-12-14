/**
 * Edge cases for LUMA-01, one per "Team check" in the PRD (pages 14-17) and per
 * test instruction in the shared handoff file. Each lists its events and the
 * final state the frontend must show. All synthetic.
 */
import { inOrder, sampleEvent } from './luma-01'

export type Expected = {
  /** The preview the merchant is looking at. */
  currentPreview: string | null
  /** Person 2's latest retest status per preview (null: no retest yet). */
  retestStatus: Record<string, 'pass' | 'fail' | 'blocked' | 'review' | null>
  /** Whether "Approve for release review" is enabled right now. */
  canApprove: boolean
  /** Text the disabled reason must contain, when approval is not possible. */
  blockedReasonIncludes?: string
  /** The decision that stands, if any. */
  decision: { preview: string; decision: string } | null
  /** Decisions refused, by preview revision. */
  refusedDecisions: string[]
  /** Decisions kept as history after the rules changed, by preview revision. */
  historicalDecisions?: string[]
  /** Messages rejected outright, with the reason. */
  rejected: { event_id: string | undefined; reason: string }[]
  /** Messages still waiting for their parent. */
  quarantined: number
  counts: { issues: number; claims: number; previews: number }
}

export type EdgeCase = {
  name: string
  description: string
  events: Record<string, unknown>[]
  expected: Expected
}

const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

/** The full story as the PRD tells it: B1 fails, P0 fails the control, P1 passes and is approved. */
const happyEnd: Expected = {
  currentPreview: 'P1',
  retestStatus: { P0: 'fail', P1: 'pass' },
  canApprove: false,
  blockedReasonIncludes: 'already recorded',
  decision: { preview: 'P1', decision: 'approve_for_release_review' },
  refusedDecisions: [],
  rejected: [],
  quarantined: 0,
  counts: { issues: 1, claims: 2, previews: 2 },
}

function withoutAgentEvidence(event: Record<string, unknown>, status: string) {
  const copy = structuredClone(event) as {
    data: {
      status: string
      control_status: string
      observed: Record<string, Record<string, unknown>>
    }
  }
  for (const cohort of Object.values(copy.data.observed)) {
    delete cohort.agent_tool
    delete cohort.agent_reported_line_cents
    cohort.evidence_refs = (cohort.evidence_refs as string[]).filter((r) => !r.endsWith(':agent'))
  }
  copy.data.status = status
  copy.data.control_status = status

  return copy
}

export const EDGE_CASES: EdgeCase[] = [
  {
    name: 'main story',
    description: 'All 10 messages in order.',
    events: inOrder(...ALL),
    expected: happyEnd,
  },
  {
    name: 'duplicate messages',
    description:
      'Messages 3-5 replayed with the same event_id. Expect one task, one claim, one preview.',
    events: [...inOrder(...ALL), ...inOrder(3, 4, 5, 3)],
    expected: happyEnd,
  },
  {
    name: 'late P0 result after P1 verdict',
    description:
      'Handoff instruction 3: the first retest (P0) arrives after the second (P1). P1 stays current.',
    events: inOrder(1, 2, 3, 4, 5, 7, 8, 9, 6, 10),
    expected: happyEnd,
  },
  {
    name: 'late P0 result before P1 verdict',
    description:
      'The P0 retest arrives after P1 is ready but before P1 is checked. P1 is current and still needs its own verdict.',
    events: inOrder(1, 2, 3, 4, 5, 7, 8, 6),
    expected: {
      currentPreview: 'P1',
      retestStatus: { P0: 'fail', P1: null },
      canApprove: false,
      blockedReasonIncludes: 'needs a retest of P1',
      decision: null,
      refusedDecisions: [],
      rejected: [],
      quarantined: 0,
      counts: { issues: 1, claims: 2, previews: 2 },
    },
  },
  {
    name: 'preview before its claim',
    description:
      'preview.ready (5) arrives before repair.claimed (4). It waits, then joins; the end state is unchanged.',
    events: inOrder(1, 2, 3, 5, 4, 6, 7, 8, 9, 10),
    expected: happyEnd,
  },
  {
    name: 'stuck without a parent',
    description:
      'preview.ready for A1 arrives but its claim never does. It stays quarantined and nothing shows for it.',
    events: inOrder(1, 2, 3, 5),
    expected: {
      currentPreview: null,
      retestStatus: {},
      canApprove: false,
      blockedReasonIncludes: 'No proposed change',
      decision: null,
      refusedDecisions: [],
      rejected: [],
      quarantined: 1,
      counts: { issues: 1, claims: 0, previews: 0 },
    },
  },
  {
    name: 'stale decision for P0',
    description:
      'Handoff instruction 4: the decision names P0 instead of P1. It is refused; P1 can still be approved.',
    events: [
      ...inOrder(1, 2, 3, 4, 5, 6, 7, 8, 9),
      (() => {
        const d = sampleEvent(10) as { data: Record<string, unknown> }
        d.data.preview_revision = 'P0'
        d.data.attempt = 'A1'

        return d
      })(),
    ],
    expected: {
      ...happyEnd,
      canApprove: true,
      blockedReasonIncludes: undefined,
      decision: null,
      refusedDecisions: ['P0'],
    },
  },
  {
    name: 'missing P1 evidence, blocked verdict',
    description:
      'Handoff instruction 5: the agent evidence is removed from P1 and Person 2 reports blocked. No approval; the decision is refused.',
    events: [
      ...inOrder(1, 2, 3, 4, 5, 6, 7, 8),
      withoutAgentEvidence(sampleEvent(9), 'blocked'),
      sampleEvent(10),
    ],
    expected: {
      ...happyEnd,
      retestStatus: { P0: 'fail', P1: 'blocked' },
      canApprove: false,
      blockedReasonIncludes: 'blocked',
      decision: null,
      refusedDecisions: ['P1'],
    },
  },
  {
    name: 'missing P1 evidence, still marked pass',
    description:
      'Defensive: evidence is missing but the message says pass. The UI still refuses approval.',
    events: [...inOrder(1, 2, 3, 4, 5, 6, 7, 8), withoutAgentEvidence(sampleEvent(9), 'pass')],
    expected: {
      ...happyEnd,
      canApprove: false,
      blockedReasonIncludes: 'incomplete',
      decision: null,
    },
  },
  {
    name: 'bad version and missing identity',
    description:
      'A 2.0 message and one without case_id are rejected; the case is otherwise unchanged.',
    events: [
      ...inOrder(...ALL),
      { ...sampleEvent(2), event_id: 'bad-version', version: '2.0' },
      (() => {
        const e = { ...sampleEvent(3), event_id: 'no-case' }
        delete (e as Record<string, unknown>).case_id

        return e
      })(),
    ],
    expected: {
      ...happyEnd,
      rejected: [
        { event_id: 'bad-version', reason: 'unknown_major_version' },
        { event_id: 'no-case', reason: 'missing_identity' },
      ],
    },
  },
  {
    name: 'rules changed after approval',
    description:
      'A new request under HOLIDAY-2 arrives. Earlier results become historical and approval needs a fresh check.',
    events: [
      ...inOrder(...ALL),
      (() => {
        const r = sampleEvent(1) as Record<string, unknown> & { data: Record<string, unknown> }
        r.event_id = 'rerun-01'
        r.run_id = 'R4'
        r.at = '2026-12-13T20:10:00Z'
        r.data.snapshot = 'HOLIDAY-2'
        r.data.target_revision = 'P1'

        return r
      })(),
    ],
    expected: {
      ...happyEnd,
      canApprove: false,
      blockedReasonIncludes: 'older rules',
      decision: null,
      historicalDecisions: ['P1'],
    },
  },
]
