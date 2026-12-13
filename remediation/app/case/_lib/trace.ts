/**
 * Builds the read-only repair trace from the case's event list.
 * Pure functions, no I/O. Fields are read loosely: anything missing renders as Unavailable.
 * The UI never re-derives a price or a verdict; it only arranges what writers recorded.
 */

export type Json = Record<string, unknown>

export type TraceEvent = {
  version: string
  event_id: string
  case_id: string
  run_id: string
  kind: string
  owner: number
  at: string
  data: Json
}

export function obj(value: unknown): Json | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : undefined
}

export function str(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

export function arr(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function isEvent(value: unknown): value is TraceEvent {
  const e = obj(value)
  return (
    !!e &&
    typeof e.event_id === 'string' &&
    typeof e.kind === 'string' &&
    typeof e.at === 'string' &&
    obj(e.data) !== undefined
  )
}

/** Accepts a bare array or `{ events: [...] }`; drops malformed items, dedupes by event_id, orders by time. */
export function normalizeEvents(raw: unknown, caseId: string): TraceEvent[] {
  const list = Array.isArray(raw) ? raw : arr(obj(raw)?.events)
  const seen = new Set<string>()
  const out: { e: TraceEvent; i: number }[] = []
  list.forEach((item, i) => {
    if (!isEvent(item)) return
    if (item.case_id && item.case_id !== caseId) return
    if (seen.has(item.event_id)) return
    seen.add(item.event_id)
    out.push({ e: item, i })
  })
  out.sort((a, b) => {
    const ta = Date.parse(a.e.at)
    const tb = Date.parse(b.e.at)
    if (ta !== tb && !Number.isNaN(ta) && !Number.isNaN(tb)) return ta - tb
    return a.i - b.i
  })
  return out.map((x) => x.e)
}

export type Attempt = {
  id: string
  claimed?: TraceEvent
  preview?: TraceEvent
  rejected?: TraceEvent
  escalated?: TraceEvent
  retests: TraceEvent[]
  reviewRequested?: TraceEvent
  retired?: TraceEvent
  decisions: TraceEvent[]
  validations: TraceEvent[]
}

export type Trace = {
  caseId: string
  events: TraceEvent[]
  runRequested?: TraceEvent
  finding?: TraceEvent
  issue?: TraceEvent
  attempts: Attempt[]
  other: TraceEvent[]
  production: {
    before?: string
    after?: string
    decisionSaysChanged?: boolean
  }
}

const ATTEMPT_KINDS = new Set([
  'repair.claimed',
  'preview.ready',
  'repair.rejected',
  'repair.escalated',
  'retest.checked',
  'review.requested',
  'preview.retired',
  'decision.recorded',
  'decision.validated',
])

function preflightOf(preview: TraceEvent | undefined): Json | undefined {
  return obj(preview?.data.preflight)
}

export function productionIds(preflight: Json | undefined): { before?: string; after?: string } {
  if (!preflight) return {}
  return {
    before: str(preflight.production_deployment_before) ?? str(preflight.production_deployment_id_before),
    after: str(preflight.production_deployment_after) ?? str(preflight.production_deployment_id_after),
  }
}

export function buildTrace(caseId: string, events: TraceEvent[]): Trace {
  const attempts = new Map<string, Attempt>()
  const other: TraceEvent[] = []
  let runRequested: TraceEvent | undefined
  let finding: TraceEvent | undefined
  let issue: TraceEvent | undefined

  const attemptFor = (id: string): Attempt => {
    let a = attempts.get(id)
    if (!a) {
      a = { id, retests: [], decisions: [], validations: [] }
      attempts.set(id, a)
    }
    return a
  }

  for (const e of events) {
    if (e.kind === 'run.requested' && !runRequested) {
      runRequested = e
      continue
    }
    if (e.kind === 'run.checked' && !finding) {
      finding = e
      continue
    }
    if (e.kind === 'issue.opened' && !issue) {
      issue = e
      continue
    }
    const attemptId = str(e.data.attempt)
    if (!ATTEMPT_KINDS.has(e.kind) || !attemptId) {
      other.push(e)
      continue
    }
    const a = attemptFor(attemptId)
    switch (e.kind) {
      case 'repair.claimed':
        a.claimed ??= e
        break
      case 'preview.ready':
        a.preview = e
        break
      case 'repair.rejected':
        a.rejected = e
        break
      case 'repair.escalated':
        a.escalated = e
        break
      case 'retest.checked':
        a.retests.push(e)
        break
      case 'review.requested':
        a.reviewRequested = e
        break
      case 'preview.retired':
        a.retired = e
        break
      case 'decision.recorded':
        a.decisions.push(e)
        break
      case 'decision.validated':
        a.validations.push(e)
        break
    }
  }

  const list = [...attempts.values()]

  // Production deployment: earliest "before" and latest "after" across preflights.
  let before: string | undefined
  let after: string | undefined
  for (const a of list) {
    const ids = productionIds(preflightOf(a.preview))
    before ??= ids.before
    if (ids.after) after = ids.after
  }
  let decisionSaysChanged: boolean | undefined
  for (const a of list) {
    // decision.validated is the repair service's own record; it wins over decision.recorded.
    for (const d of [...a.decisions, ...a.validations]) {
      if (typeof d.data.production_changed === 'boolean') decisionSaysChanged = d.data.production_changed
    }
  }

  return {
    caseId,
    events,
    runRequested,
    finding,
    issue,
    attempts: list,
    other,
    production: { before, after, decisionSaysChanged },
  }
}

/** Latest attempt that produced a preview; the one a judge should inspect first. */
export function featuredAttempt(trace: Trace): Attempt | undefined {
  const withPreview = trace.attempts.filter((a) => a.preview)
  const verified = withPreview.filter((a) => a.retests.at(-1)?.data.status === 'pass' && !a.retired)
  return verified.at(-1) ?? withPreview.at(-1) ?? trace.attempts.at(-1)
}

export type StatusWord = 'pass' | 'fail' | 'blocked' | 'review' | 'pending' | 'historical' | 'unavailable' | 'notReached'

/**
 * Summarises an attempt for its header. The independent verifier's retest decides pass/fail;
 * nothing else does. A retired preview keeps its verdict and gets a separate Historical pill.
 */
export function attemptStatus(a: Attempt): { status: StatusWord; label: string } {
  if (a.rejected) return { status: 'fail', label: 'Rejected by scope gate' }
  if (a.escalated && !a.preview) return { status: 'review', label: 'Escalated' }
  const last = a.retests.at(-1)
  if (last) {
    const s = last.data.status
    if (s === 'pass') return { status: 'pass', label: 'Independent retest' }
    if (s === 'fail') return { status: 'fail', label: 'Independent retest' }
    if (s === 'blocked') return { status: 'blocked', label: 'Independent retest' }
    if (s === 'review') return { status: 'review', label: 'Independent retest' }
    return { status: 'unavailable', label: 'Independent retest' }
  }
  if (a.preview) return { status: 'pending', label: 'Awaiting independent retest' }
  return { status: 'pending', label: 'Repair in progress' }
}

/** Scope-gate record on preview.ready (or repair.rejected when the gate refused the patch). */
export function scopeGateOf(a: Attempt): { status?: string; violations: Json[]; files: Json[] } | undefined {
  const gate = obj(a.preview?.data.scope_gate) ?? obj(a.rejected?.data.scope_gate)
  const rejectedViolations = arr(a.rejected?.data.violations).map(obj).filter((v): v is Json => !!v)
  if (!gate && !a.rejected) return undefined
  return {
    status: str(gate?.status) ?? (a.rejected ? 'reject' : undefined),
    violations: [...arr(gate?.violations).map(obj).filter((v): v is Json => !!v), ...rejectedViolations],
    files: arr(gate?.files).map(obj).filter((f): f is Json => !!f),
  }
}

/** Immutable preview URL: isolated_target when it is a URL, else the browser target. */
export function previewUrl(preview: TraceEvent | undefined): string | undefined {
  if (!preview) return undefined
  const target = str(preview.data.isolated_target)
  if (target && /^https?:\/\//.test(target)) return target
  return str(obj(obj(preview.data.targets)?.browser)?.url)
}

/**
 * True when a preview.ready predates the v1.1 Factory fields (Person 1's synthetic sample).
 * The UI collapses those rows into one line instead of a column of "Unavailable".
 */
export function predatesFactoryFields(preview: TraceEvent | undefined): boolean {
  if (!preview) return false
  const d = preview.data
  return (
    d.origin === undefined &&
    d.pr_url === undefined &&
    d.factory_session_ref === undefined &&
    d.scope_gate === undefined &&
    d.preflight === undefined
  )
}

export type ProductionProof = {
  status: StatusWord
  label: string
  basis: 'deployments' | 'decision' | 'none'
}

/**
 * Whether the live store was modified. Deployment ids from preflight are the strongest proof;
 * without them, fall back to the production_changed flag on the decision records.
 */
export function productionProof(trace: Trace): ProductionProof {
  const { before, after, decisionSaysChanged } = trace.production
  if (before && after) {
    return before === after
      ? { status: 'pass', label: 'Live store untouched', basis: 'deployments' }
      : { status: 'fail', label: 'Production deployment changed', basis: 'deployments' }
  }
  if (decisionSaysChanged === false) return { status: 'pass', label: 'Not modified (decision record)', basis: 'decision' }
  if (decisionSaysChanged === true) return { status: 'fail', label: 'Modified (decision record)', basis: 'decision' }
  return { status: 'pending', label: 'Not yet recorded', basis: 'none' }
}
