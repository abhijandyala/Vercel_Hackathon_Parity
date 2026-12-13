#!/usr/bin/env node
// Fallback "Run comparison" for the demo, operated by the team (stands in for Person 1's button).
// Sends one run.requested to Person 2's verifier (x-parity-secret) and to Person 3's remediation
// inbox (x-parity-signature: sha256=HMAC(PARITY_KEY_P1, raw body)). Secrets are read from files or env;
// they are never printed.
//
// Usage:
//   node scripts/start-case.mjs --case LUMA-01 --verifier https://<tunnel>/api/events \
//     [--remediation https://parity-remediation.vercel.app/api/events] [--secrets <dir>] [--run R1]
import { createHmac, randomUUID } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, v, i, a) => (v.startsWith('--') ? [...acc, [v.slice(2), a[i + 1]]] : acc), []),
)
const caseId = args.case ?? 'LUMA-01'
const runId = args.run ?? 'R1'
const verifier = args.verifier ?? process.env.PERSON2_URL
const remediation = args.remediation ?? 'https://parity-remediation.vercel.app/api/events'
const secretsDir = args.secrets ?? process.env.PARITY_SECRETS_DIR

if (!/^[A-Z][A-Z0-9]{1,15}-\d{2,4}$/.test(caseId)) throw new Error(`bad case id ${caseId}`)
if (!verifier) throw new Error('pass --verifier <url>/api/events (Person 2) or set PERSON2_URL')

function secret(name) {
  if (process.env[name]) return process.env[name].trim()
  const file = secretsDir && join(secretsDir, `${name}.txt`)
  if (file && existsSync(file)) return readFileSync(file, 'utf8').trim()
  throw new Error(`missing secret ${name} (set env or --secrets <dir>)`)
}
const p1Key = secret('PARITY_KEY_P1')
const sharedSecret = secret('PERSON2_WEBHOOK_SECRET')

const event = {
  version: '1.0',
  event_id: `run.requested:${caseId}:${runId}:${randomUUID()}`,
  case_id: caseId,
  run_id: runId,
  kind: 'run.requested',
  owner: 1,
  at: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
  data: {
    store_ref: 'sample:luma',
    scenario: 'holiday_offer',
    variant: 'LUMA-100',
    market: 'US',
    currency: 'USD',
    quantity: 1,
    cohort: ['new', 'returning'],
    target_revision: 'B1',
    permission_ref: 'sample:test-only',
    snapshot: 'HOLIDAY-1',
  },
}
const body = JSON.stringify(event)

async function post(url, headers, timeoutMs) {
  const started = Date.now()
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body,
      signal: AbortSignal.timeout(timeoutMs),
    })
    const text = await res.text()
    return { status: res.status, ms: Date.now() - started, body: text.slice(0, 400) }
  } catch (err) {
    const timedOut = err?.name === 'TimeoutError'
    return { status: timedOut ? 'pending (timeout; the verifier keeps working)' : 'error', ms: Date.now() - started, body: String(err?.message ?? err) }
  }
}

console.log(`run.requested ${event.event_id} for ${caseId}/${runId} (sent by the team as Person 1's stand-in)`)
// Person 3 first (fast), then Person 2 (it shops both paths before answering: 14-52 s).
const sig = `sha256=${createHmac('sha256', p1Key).update(body).digest('hex')}`
console.log('remediation ->', await post(remediation, { 'x-parity-signature': sig }, 15_000))
console.log('verifier    ->', await post(verifier, { 'x-parity-secret': sharedSecret }, 90_000))
