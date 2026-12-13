/**
 * Starts a Factory Droid repair run through a webhook automation (docs.factory.com/automations/custom,
 * read 2026-12-13): POST JSON to the automation's URL with the `X-Webhook-Secret` header. Factory
 * passes the raw body to the run. It answers 200 before the run starts; 401 bad secret, 404 unknown
 * URL, 413 body over 200 KiB, 429 over 60 requests a minute. An identical body within 10 minutes is
 * deduped, so each delivery carries a random nonce. Default cap: 10 runs an hour per automation.
 */
import { randomUUID } from 'node:crypto'
import { failFromResponse, requireEnv } from './env'

export const FACTORY_BODY_MAX_BYTES = 200 * 1024

export type RepairMeta = {
  case_id: string
  /** The attempt label the fork's automation puts in its branch name `parity/{case_id}/{attempt}`, e.g. "A1". */
  attempt: string
  branch: string
  preview_revision: string
  [extra: string]: unknown
}

export type TriggerResult = { status: number; nonce: string; bytes: number }

export function buildRepairBody(brief: string, meta: RepairMeta, nonce: string = randomUUID()): string {
  return JSON.stringify({
    source: 'parity-remediation',
    kind: 'repair.requested',
    ...meta,
    brief,
    nonce,
    sent_at: new Date().toISOString(),
  })
}

export async function triggerRepair(brief: string, meta: RepairMeta): Promise<TriggerResult> {
  const nonce = randomUUID()
  const body = buildRepairBody(brief, meta, nonce)
  const bytes = new TextEncoder().encode(body).byteLength
  if (bytes > FACTORY_BODY_MAX_BYTES) {
    throw new Error(`factory body is ${bytes} bytes, over the 200 KiB limit: shorten the brief`)
  }
  const res = await fetch(requireEnv('FACTORY_AUTOMATION_URL'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Webhook-Secret': requireEnv('FACTORY_AUTOMATION_SECRET') },
    body,
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) await failFromResponse('factory', res)
  return { status: res.status, nonce, bytes }
}
