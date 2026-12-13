/**
 * Person 2's verifier, as its code actually speaks (branch `origin/person-2`, read 2026-12-13 at b29feae):
 *
 * - Inbound: `POST {PERSON2_URL}` (their `app/api/events/route.ts`), body = one bare envelope, header
 *   `x-parity-secret: <their PARITY_WEBHOOK_SECRET, our PERSON2_WEBHOOK_SECRET>` compared in constant time (`lib/http.ts:10-14`). No HMAC.
 *   Answers 202 accepted/quarantined, 200 duplicate, 422 rejected, 401 unauthorized (`lib/http.ts:8`).
 *   Their ledger (`lib/verifier/ledger.ts:20-28`) knows only the seven PRD kinds; any other kind is
 *   rejected, so only `repair.claimed` and `preview.ready` go to them from us.
 *   `preview.ready` is handled synchronously: the retest runs before the response (`lib/service.ts:86-96`),
 *   which can take minutes, so a timeout on our side does not mean the event was lost.
 * - Outbound: they POST `run.checked`, `issue.opened` and `retest.checked` to each URL in their
 *   `PARITY_SUBSCRIBERS`, with the same `x-parity-secret` header (`lib/runtime.ts:32-48`).
 *   A path that produced no quote is `null` (`lib/contract/types.ts:43-48`); our contract models it
 *   as absent, so `normalizeInbound` drops those nulls before parsing.
 */
import { SIGNATURE_HEADER, sign } from './signing'
import { optionalEnv } from './env'
import { timingSafeEqual } from 'node:crypto'

export const SECRET_HEADER = 'x-parity-secret'
/** Our name for the shared secret; its value equals Person 2's `PARITY_WEBHOOK_SECRET`. */
export const SECRET_ENV = 'PERSON2_WEBHOOK_SECRET'
/** Person 2's `/api/events` URL on their deployment. */
export const URL_ENV = 'PERSON2_URL'

/** Our kinds Person 2's ledger accepts. Everything else we emit is ours alone. */
export const FORWARDED_KINDS: ReadonlySet<string> = new Set([
  'repair.claimed',
  'preview.ready',
  // Person 2's ledger (person-2 63b5e46) accepts these to close a claim, so a newer attempt can claim.
  'repair.rejected',
  'repair.released',
])

/** Whether `given` equals the shared team secret. False when the secret is not configured. */
export function verifySharedSecret(given: string | null | undefined, secret: string | undefined = optionalEnv(SECRET_ENV)): boolean {
  if (!given || !secret) return false
  const a = Buffer.from(given)
  const b = Buffer.from(secret)
  return a.length === b.length && timingSafeEqual(a, b)
}

export type ForwardResult =
  | { status: 'skipped'; reason: 'no_url' | 'no_secret' | 'not_forwarded_kind' }
  | { status: 'sent'; http: number; result?: string; reason?: string }
  /** Person 2 is still working on it (the retest runs inside their request). */
  | { status: 'pending'; reason: 'timeout' }
  | { status: 'failed'; http?: number; reason: string }

export type ForwardOptions = {
  url?: string
  secret?: string
  fetchImpl?: typeof fetch
  timeoutMs?: number
}

type Forwardable = { event_id: string; kind: string; owner: number }

/**
 * POSTs one of our events to Person 2 in their protocol. Never throws. A 409 counts as delivered
 * (their own publisher treats 409 as "already have it", `lib/runtime.ts:42`). Also signs the body with
 * `x-parity-signature` when `PARITY_KEY_P3` is set, so a later HMAC check on their side needs no change here.
 */
export async function forwardEvent(event: Forwardable, opts: ForwardOptions = {}): Promise<ForwardResult> {
  const url = opts.url ?? optionalEnv(URL_ENV)
  if (!url) return { status: 'skipped', reason: 'no_url' }
  if (event.owner !== 3 || !FORWARDED_KINDS.has(event.kind)) return { status: 'skipped', reason: 'not_forwarded_kind' }
  const secret = opts.secret ?? optionalEnv(SECRET_ENV)
  if (!secret) return { status: 'skipped', reason: 'no_secret' }

  const body = JSON.stringify(event)
  const headers: Record<string, string> = { 'content-type': 'application/json', [SECRET_HEADER]: secret }
  if (optionalEnv('PARITY_KEY_P3')) headers[SIGNATURE_HEADER] = sign(body)
  try {
    const res = await (opts.fetchImpl ?? fetch)(url, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(opts.timeoutMs ?? 15_000),
    })
    let answer: { result?: string; reason?: string; error?: string } = {}
    try {
      answer = (await res.json()) as typeof answer
    } catch {
      // body is optional
    }
    if (!res.ok && res.status !== 409) return { status: 'failed', http: res.status, reason: answer.reason ?? answer.error ?? `http_${res.status}` }
    return { status: 'sent', http: res.status, result: answer.result, reason: answer.reason }
  } catch (error) {
    const name = (error as Error).name
    if (name === 'TimeoutError' || name === 'AbortError') return { status: 'pending', reason: 'timeout' }
    return { status: 'failed', reason: name }
  }
}

const NULLABLE_OBSERVATION_KEYS = ['browser', 'agent_tool', 'agent_reported_line_cents'] as const

/**
 * Person 2 writes `null` for a path that never reached a quote; our contract leaves such a path
 * absent. Returns a copy with those nulls dropped from `data.observed[cohort]` on `run.checked`
 * and `retest.checked`; anything else is returned unchanged.
 */
export function normalizeInbound(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) return raw
  const env = raw as { kind?: unknown; data?: unknown }
  if (env.kind !== 'run.checked' && env.kind !== 'retest.checked') return raw
  if (typeof env.data !== 'object' || env.data === null) return raw
  const data = env.data as { observed?: unknown }
  if (typeof data.observed !== 'object' || data.observed === null) return raw

  const observed: Record<string, unknown> = {}
  for (const [cohort, obs] of Object.entries(data.observed as Record<string, unknown>)) {
    if (typeof obs !== 'object' || obs === null) {
      observed[cohort] = obs
      continue
    }
    const copy = { ...(obs as Record<string, unknown>) }
    for (const key of NULLABLE_OBSERVATION_KEYS) if (copy[key] === null) delete copy[key]
    observed[cohort] = copy
  }
  return { ...env, data: { ...data, observed } }
}
