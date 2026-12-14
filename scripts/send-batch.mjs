// Plays the verifier's role for a multi-defect store: POSTs a batch of findings to the remediation
// service, which starts a Factory Workstream for it automatically. Never prints the secret.
// Usage: node scripts/send-batch.mjs <batch.json> [--url https://parity-remediation.vercel.app] [--secrets <dir>]
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const args = Object.fromEntries(process.argv.slice(3).reduce((acc, v, i, a) => (v.startsWith('--') ? [...acc, [v.slice(2), a[i + 1]]] : acc), []))
const file = process.argv[2]
if (!file) throw new Error('usage: node scripts/send-batch.mjs <batch.json>')
const url = (args.url ?? process.env.PARITY_URL ?? 'https://parity-remediation.vercel.app').replace(/\/$/, '') + '/api/batches'
const secret = process.env.PERSON2_WEBHOOK_SECRET ?? (args.secrets ? readFileSync(join(args.secrets, 'PERSON2_WEBHOOK_SECRET.txt'), 'utf8').trim() : '')
if (!secret) throw new Error('missing secret: set PERSON2_WEBHOOK_SECRET or pass --secrets <dir>')
const body = readFileSync(file, 'utf8')
const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-parity-secret': secret }, body, signal: AbortSignal.timeout(60_000) })
console.log(res.status, (await res.text()).split(secret).join('[REDACTED]'))
