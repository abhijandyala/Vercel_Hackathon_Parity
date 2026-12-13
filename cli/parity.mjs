#!/usr/bin/env node
/**
 * parity: zero-dependency CLI for Parity's optional developer access.
 *
 * Talks to the same MCP endpoint an assistant uses (POST <url>/api/mcp, JSON-RPC over
 * Streamable HTTP), so it gets exactly the same token check, tenant and case-id rules,
 * rate limit, redaction and review gates. It never starts or approves work.
 *
 *   node cli/parity.mjs case     LUMA-01 --url https://<remediation-host> [--token T] [--json]
 *   node cli/parity.mjs evidence LUMA-01 --url ... [--kind retest.checked] [--limit 20]
 *   node cli/parity.mjs check    LUMA-01 --url ...          # exit 0 only when verified
 *   node cli/parity.mjs proposal LUMA-01 --url ...          # shows the gates; starts nothing
 *
 * Env fallbacks: PARITY_URL, PARITY_DEVACCESS_TOKEN, VERCEL_AUTOMATION_BYPASS_SECRET
 * (sent as x-vercel-protection-bypass for protected deployments).
 * Exit codes: 0 ok / verified, 1 not verified, 2 usage, network or access error.
 */
import process from 'node:process'

const PROTOCOL_VERSION = '2025-11-25'
const COMMANDS = {
  case: 'parity_get_case',
  evidence: 'parity_list_evidence',
  check: 'parity_get_case',
  proposal: 'parity_request_proposal',
}

const USAGE = `usage: parity <case|evidence|check|proposal> <CASE_ID> --url <remediation-url>
       [--token <token>] [--tenant sample] [--kind <event kind>] [--limit <n>] [--json]
env:   PARITY_URL, PARITY_DEVACCESS_TOKEN, VERCEL_AUTOMATION_BYPASS_SECRET`

function parseArgs(argv) {
  const positional = []
  const flags = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--json' || a === '-h' || a === '--help') flags[a.replace(/^-+/, '')] = true
    else if (a.startsWith('--')) {
      const eq = a.indexOf('=')
      if (eq > 0) flags[a.slice(2, eq)] = a.slice(eq + 1)
      else flags[a.slice(2)] = argv[++i]
    } else positional.push(a)
  }
  return { positional, flags }
}

function fail(message, code = 2) {
  process.stderr.write(`parity: ${message}\n`)
  process.exit(code)
}

async function rpc(endpoint, headers, id, method, params) {
  let res
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
    })
  } catch (error) {
    fail(`cannot reach ${endpoint}: ${error.cause?.code ?? error.message}`)
  }
  if (res.status === 401) fail('not authorized: check --token / PARITY_DEVACCESS_TOKEN (and Vercel deployment protection)')
  if (res.status === 202) return null
  const type = res.headers.get('content-type') ?? ''
  if (!type.includes('application/json')) fail(`unexpected ${res.status} ${type || 'response'} from ${endpoint}`)
  const body = await res.json()
  if (body.error) fail(`${method}: ${body.error.message} (${body.error.code})`)
  return body.result
}

function printSummary(s) {
  const lines = [
    `case        ${s.case_id} (${s.tenant})`,
    `status      ${s.status}${s.verified ? ' · verified' : ' · not verified'}`,
  ]
  if (s.issue) lines.push(`issue       ${s.issue.failed_check}`, `rule        ${s.issue.expected_rule}`)
  const a = s.current_attempt
  if (a) {
    lines.push(`attempt     ${a.attempt} → ${a.preview_revision} (${a.status}${a.origin ? `, ${a.origin}` : ''})`)
    if (a.preview_url) lines.push(`preview     ${a.preview_url}${a.preview_retired ? ' (retired)' : ''}`)
    if (a.pr_url) lines.push(`pr          ${a.pr_url}`)
  }
  for (const v of s.verdicts) {
    lines.push(
      `verdict     ${v.attempt}/${v.preview_revision}: ${v.status} (control ${v.control_status}${v.complete ? '' : ', incomplete'})${v.historical ? ' [historical]' : ''}`,
    )
  }
  if (s.decision) lines.push(`decision    ${s.decision.decision} → ${s.decision.outcome} on ${s.decision.attempt}/${s.decision.preview_revision}`)
  if (s.escalated) lines.push(`escalated   ${s.escalated.reason_code}`)
  lines.push(`production  ${s.production_unchanged === null ? 'unknown' : s.production_unchanged ? 'unchanged' : 'CHANGED'}`)
  process.stdout.write(`${lines.join('\n')}\n`)
}

function printEvidence(e) {
  const historical = new Set(e.historical_event_ids)
  process.stdout.write(`${e.case_id}: ${e.count} of ${e.total} events\n`)
  for (const ev of e.events) {
    const tag = historical.has(ev.event_id) ? ' [historical]' : ''
    process.stdout.write(`${ev.at}  ${ev.kind.padEnd(18)} owner ${ev.owner}  ${ev.event_id}${tag}\n`)
  }
}

function printProposal(p) {
  process.stdout.write(
    [
      `${p.case_id}: proposal not started (case ${p.case_status}${p.verified ? ', verified' : ''})`,
      `next        ${p.next_gate}`,
      'gates:',
      ...p.gates.map((g, i) => `  ${i + 1}. ${g}`),
    ].join('\n') + '\n',
  )
}

async function main() {
  const { positional, flags } = parseArgs(process.argv.slice(2))
  if (flags.help || flags.h) {
    process.stdout.write(`${USAGE}\n`)
    return
  }
  const [command, caseId] = positional
  if (!COMMANDS[command] || !caseId) fail(USAGE)

  const base = flags.url ?? process.env.PARITY_URL
  if (!base) fail('missing --url (or PARITY_URL)')
  const token = flags.token ?? process.env.PARITY_DEVACCESS_TOKEN
  if (!token) fail('missing --token (or PARITY_DEVACCESS_TOKEN)')

  let endpoint
  try {
    endpoint = new URL('/api/mcp', base).toString()
  } catch {
    fail(`bad --url ${base}`)
  }

  const headers = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    authorization: `Bearer ${token}`,
  }
  const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET
  if (bypass) headers['x-vercel-protection-bypass'] = bypass

  const init = await rpc(endpoint, headers, 1, 'initialize', {
    protocolVersion: PROTOCOL_VERSION,
    capabilities: {},
    clientInfo: { name: 'parity-cli', version: '0.1.0' },
  })
  headers['mcp-protocol-version'] = init.protocolVersion
  await rpc(endpoint, headers, undefined, 'notifications/initialized')

  const args = { case_id: caseId }
  if (flags.tenant) args.tenant = flags.tenant
  if (command === 'evidence') {
    if (flags.kind) args.kind = flags.kind
    if (flags.limit) args.limit = Number(flags.limit)
  }
  const result = await rpc(endpoint, headers, 2, 'tools/call', { name: COMMANDS[command], arguments: args })
  const payload = JSON.parse(result.content?.[0]?.text ?? '{}')
  if (result.isError) fail(`${payload.error}: ${payload.message}${payload.retry_after_s ? ` (retry in ${payload.retry_after_s}s)` : ''}`)

  if (flags.json) process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`)
  else if (command === 'evidence') printEvidence(payload)
  else if (command === 'proposal') printProposal(payload)
  else printSummary(payload)

  if (command === 'check' && !payload.verified) {
    process.stderr.write(`parity: ${caseId} is not verified (status ${payload.status})\n`)
    process.exit(1)
  }
}

main().catch((error) => fail(error.message))
