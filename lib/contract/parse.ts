import { DATA_SCHEMAS, KIND_OWNER, envelope, type Kind, type ParityEvent } from './schemas'

/** The contract major version this frontend understands. */
export const SUPPORTED_MAJOR = 1

export type RejectReason =
  | 'not_an_object'
  | 'missing_identity'
  | 'unknown_major_version'
  | 'unknown_kind'
  | 'owner_mismatch'
  | 'invalid_data'

export type ParseResult =
  | { ok: true; event: ParityEvent }
  | { ok: false; reason: RejectReason; event_id?: string; detail?: string }

const IDENTITY = [
  'version',
  'event_id',
  'case_id',
  'run_id',
  'kind',
  'owner',
  'at',
  'data',
] as const

const isKind = (kind: string): kind is Kind => Object.hasOwn(KIND_OWNER, kind)

/**
 * Validates one incoming message (PRD page 5): reject unknown major versions,
 * missing identity, an unknown kind, a kind written by the wrong owner, or data
 * that breaks the shared shape. Never throws.
 */
export function parseEvent(raw: unknown): ParseResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, reason: 'not_an_object' }
  }
  const record = raw as Record<string, unknown>
  const eventId = typeof record.event_id === 'string' ? record.event_id : undefined
  const fail = (reason: RejectReason, detail?: string): ParseResult => ({
    ok: false,
    reason,
    event_id: eventId,
    detail,
  })

  const missing = IDENTITY.filter((key) => record[key] === undefined || record[key] === '')
  if (missing.length > 0) {
    return fail('missing_identity', missing.join(', '))
  }

  const head = envelope.safeParse(raw)
  if (!head.success) {
    return fail('missing_identity', head.error.issues.map((i) => i.path.join('.')).join(', '))
  }

  const major = Number(head.data.version.split('.')[0])
  if (major !== SUPPORTED_MAJOR) {
    return fail('unknown_major_version', head.data.version)
  }

  const kind = head.data.kind
  if (!isKind(kind)) {
    return fail('unknown_kind', kind)
  }
  if (head.data.owner !== KIND_OWNER[kind]) {
    return fail('owner_mismatch', `${kind} is written by owner ${KIND_OWNER[kind]}`)
  }

  const data = DATA_SCHEMAS[kind].safeParse(head.data.data)
  if (!data.success) {
    return fail(
      'invalid_data',
      data.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    )
  }

  return { ok: true, event: { ...head.data, kind, data: data.data } as ParityEvent }
}
