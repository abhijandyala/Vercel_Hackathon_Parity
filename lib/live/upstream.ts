/**
 * Server-only: the two teammates' services, as the integration guide describes them
 * (docs/handoff/for-person-1-final.md). Secrets stay here; the browser only ever talks to our
 * own /api/live/events route.
 *
 * - Person 2 (verifier): GET/POST with header `x-parity-secret`.
 * - Person 3 (repairs): public GET; POST signed with `x-parity-signature: sha256=<HMAC of body>`.
 */
import { createHmac } from 'node:crypto'

export type LiveConfig = {
  /** The one live case this deployment follows. Unset: live checks are off. */
  caseId?: string
  verifierEvents: string
  repairsBase: string
  webhookSecret?: string
  signingKey?: string
}

export function liveConfig(env: Record<string, string | undefined> = process.env): LiveConfig {
  return {
    caseId: env.NEXT_PUBLIC_PARITY_CASE_ID || undefined,
    verifierEvents:
      env.PARITY_VERIFIER_URL || 'https://civic-gifts-pdt-meals.trycloudflare.com/api/events',
    repairsBase: (env.PARITY_REMEDIATION_URL || 'https://parity-remediation.vercel.app').replace(
      /\/$/,
      '',
    ),
    webhookSecret: env.PARITY_WEBHOOK_SECRET || undefined,
    signingKey: env.PARITY_KEY_P1 || undefined,
  }
}

/** How one service answered: read or sent, not set up here, timed out (still pending), or failed. */
export type SourceResult = 'ok' | 'unconfigured' | 'pending' | `error:${string}`

type Fetch = typeof fetch

const READ_TIMEOUT_MS = 8_000
/** The verifier shops the store before answering (14–52 s); the guide asks for at least 90 s. */
const VERIFIER_SEND_TIMEOUT_MS = 90_000

function failure(err: unknown): SourceResult {
  if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
    return 'pending'
  }

  return 'error:network'
}

async function readJson(
  url: string,
  init: RequestInit,
  fetchImpl: Fetch,
): Promise<{ result: SourceResult; events: unknown[] }> {
  try {
    const res = await fetchImpl(url, {
      ...init,
      cache: 'no-store',
      signal: AbortSignal.timeout(READ_TIMEOUT_MS),
    })
    if (!res.ok) {
      return { result: `error:${res.status}`, events: [] }
    }
    const body = (await res.json()) as { events?: unknown }

    return { result: 'ok', events: Array.isArray(body.events) ? body.events : [] }
  } catch (err) {
    return { result: failure(err) === 'pending' ? 'error:timeout' : 'error:network', events: [] }
  }
}

const atOf = (e: unknown) =>
  typeof e === 'object' && e !== null && typeof (e as { at?: unknown }).at === 'string'
    ? (e as { at: string }).at
    : ''
const idOf = (e: unknown) =>
  typeof e === 'object' && e !== null && typeof (e as { event_id?: unknown }).event_id === 'string'
    ? (e as { event_id: string }).event_id
    : undefined

/** Both lists merged, one copy per event_id, oldest first (the guide's section 2). */
export function mergeEvents(...lists: unknown[][]): unknown[] {
  const byId = new Map<string, unknown>()
  for (const e of lists.flat()) {
    const id = idOf(e)
    if (id && !byId.has(id)) {
      byId.set(id, e)
    }
  }

  return [...byId.values()].sort((a, b) => atOf(a).localeCompare(atOf(b)))
}

export async function readCase(cfg: LiveConfig, fetchImpl: Fetch = fetch) {
  const caseId = cfg.caseId!
  const [repairs, verifier] = await Promise.all([
    readJson(`${cfg.repairsBase}/api/cases/${encodeURIComponent(caseId)}/events`, {}, fetchImpl),
    cfg.webhookSecret
      ? readJson(
          `${cfg.verifierEvents}?case_id=${encodeURIComponent(caseId)}`,
          { headers: { 'x-parity-secret': cfg.webhookSecret } },
          fetchImpl,
        )
      : Promise.resolve({ result: 'unconfigured' as SourceResult, events: [] }),
  ])

  return {
    events: mergeEvents(repairs.events, verifier.events),
    sources: { repairs: repairs.result, verifier: verifier.result },
  }
}

export function sign(body: string, key: string): string {
  return `sha256=${createHmac('sha256', key).update(body).digest('hex')}`
}

async function post(
  url: string,
  body: string,
  headers: Record<string, string>,
  timeoutMs: number,
  fetchImpl: Fetch,
): Promise<SourceResult> {
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body,
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    })

    return res.ok ? 'ok' : `error:${res.status}`
  } catch (err) {
    return failure(err)
  }
}

/** Sends one of our two messages to both services at once (the guide's sections 1 and 3). */
export async function forwardEvent(event: unknown, cfg: LiveConfig, fetchImpl: Fetch = fetch) {
  // Sign exactly the bytes we send.
  const body = JSON.stringify(event)
  const [repairs, verifier] = await Promise.all([
    cfg.signingKey
      ? post(
          `${cfg.repairsBase}/api/events`,
          body,
          { 'x-parity-signature': sign(body, cfg.signingKey) },
          READ_TIMEOUT_MS * 2,
          fetchImpl,
        )
      : Promise.resolve<SourceResult>('unconfigured'),
    cfg.webhookSecret
      ? post(
          cfg.verifierEvents,
          body,
          { 'x-parity-secret': cfg.webhookSecret },
          VERIFIER_SEND_TIMEOUT_MS,
          fetchImpl,
        )
      : Promise.resolve<SourceResult>('unconfigured'),
  ])

  return { repairs, verifier }
}
