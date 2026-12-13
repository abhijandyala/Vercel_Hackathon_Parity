#!/usr/bin/env node
// Local end-to-end smoke test across the three Parity services. See e2e/README.md.
//
// Starts three stores (B1, P0, P1), Person 2's verifier (memory Board) and Person 3's remediation
// inbox, then plays the LUMA-01 case over HTTP: run.requested -> run.checked/issue.opened ->
// repair.claimed + preview.ready (P0) -> retest -> repair.claimed + preview.ready (P1) -> retest ->
// decision.recorded. Person 3's Factory/Vercel/Board steps are not run: the harness posts the
// events our workflow would send. Every secret is a throwaway value generated per run and is never
// printed. No .env file is read.

import { spawn, spawnSync } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { createWriteStream, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const TEAM = resolve(process.env.E2E_TEAM_DIR ?? join(HERE, '.team'))
const STORES = process.env.E2E_STORES ?? 'real' // real = Person 1's store + fork builds; mock = Person 2's mock store
const AGENT = process.env.E2E_AGENT ?? 'scripted' // scripted = no LLM; gateway = real AI Gateway (needs AI_GATEWAY_API_KEY in your shell)
const WITH_P3 = process.env.E2E_SKIP_P3 !== '1'
const WITH_RISKS = process.env.E2E_RISKS !== '0'
const KEEP = process.env.E2E_KEEP === '1'

const DIR = {
  p1: join(TEAM, 'p1'),
  p2: join(TEAM, 'p2'),
  p3: join(TEAM, 'p3', 'remediation'),
  storeP0: join(TEAM, 'store-p0'),
  storeP1: join(TEAM, 'store-p1'),
}
const PORT = { p2: 4100, p3: 4300, B1: 4201, P0: 4202, P1: 4203 }
const URL_OF = (port) => `http://localhost:${port}`
// E2E_B1_URL: shop a deployed B1 (e.g. the frozen Vercel deployment) instead of starting one locally.
const REMOTE_B1 = process.env.E2E_B1_URL?.replace(/\/$/, '')
const STORE_URL = { B1: REMOTE_B1 ?? URL_OF(PORT.B1), P0: URL_OF(PORT.P0), P1: URL_OF(PORT.P1) }
const PREVIEW_HOST_SUFFIX = process.env.E2E_PREVIEW_HOST_SUFFIX ?? '-abhijandyalas-projects.vercel.app'
// An https URL on the approved preview pattern for the risk (b) probe. A real deployment (the B1 one) proves P2 shops it.
const PREVIEW_PROBE_URL = process.env.E2E_PREVIEW_PROBE_URL ?? (REMOTE_B1?.startsWith('https://') ? REMOTE_B1 : 'https://parity-luma-repairs-e2eprobe-abhijandyalas-projects.vercel.app')
const P2 = URL_OF(PORT.p2)
const P3 = URL_OF(PORT.p3)

const SECRET = {
  webhook: randomBytes(24).toString('hex'), // P2's PARITY_WEBHOOK_SECRET == our PERSON2_WEBHOOK_SECRET
  p1: randomBytes(24).toString('hex'),
  p2: randomBytes(24).toString('hex'),
  p3: randomBytes(24).toString('hex'),
  claim: randomBytes(24).toString('hex'),
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const LOGS = join(HERE, 'logs', `${stamp}-${STORES}-${AGENT}`)
mkdirSync(LOGS, { recursive: true })

const results = []
const transcript = createWriteStream(join(LOGS, 'transcript.log'))
function log(...parts) {
  const line = parts.map((p) => (typeof p === 'string' ? p : JSON.stringify(p))).join(' ')
  console.log(line)
  transcript.write(line + '\n')
}
/** status: PASS (works as the team needs), BREAK (does not), SKIP (not reached), INFO */
function record(step, status, detail) {
  results.push({ step, status, detail })
  log(`[${status}] ${step}${detail ? ` -- ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`)
}

// ---------- processes ----------

const children = []
// Never hand real credentials to the services under test.
const SCRUB = /^(AI_GATEWAY_API_KEY|VERCEL_|BLOB_|BOARD_|PARITY_|PERSON2_|FACTORY_|GITHUB_TOKEN|CLAIM_SECRET|NEXT_PUBLIC_STORE_REVISION|STORE_PROJECT_ID)/
function baseEnv(extra = {}) {
  const env = {}
  for (const [k, v] of Object.entries(process.env)) if (!SCRUB.test(k)) env[k] = v
  const browsers = process.env.PLAYWRIGHT_BROWSERS_PATH ?? (existsSync(join(TEAM, 'pw')) ? join(TEAM, 'pw') : undefined)
  if (browsers) env.PLAYWRIGHT_BROWSERS_PATH = browsers
  return { ...env, ...extra }
}

const nextBin = (cwd) => join(cwd, 'node_modules', 'next', 'dist', 'bin', 'next')

function start(name, cwd, args, env) {
  const out = createWriteStream(join(LOGS, `${name}.log`))
  const child = spawn(process.execPath, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
  child.stdout.pipe(out, { end: false })
  child.stderr.pipe(out, { end: false })
  child.on('close', (code) => out.end(`\n[exited ${code}]\n`))
  children.push({ name, child })
  return child
}

function stopAll() {
  for (const { child } of children) {
    if (child.exitCode !== null) continue
    if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    else child.kill('SIGTERM')
  }
}
process.on('SIGINT', () => {
  stopAll()
  process.exit(130)
})

function buildIfNeeded(name, cwd, env) {
  if (existsSync(join(cwd, '.next', 'BUILD_ID'))) return true
  log(`building ${name} in ${cwd} ...`)
  const r = spawnSync(process.execPath, [nextBin(cwd), 'build'], { cwd, env, encoding: 'utf8' })
  writeFileSync(join(LOGS, `build-${name}.log`), (r.stdout ?? '') + (r.stderr ?? ''))
  return r.status === 0
}

async function waitReady(url, ms = 180_000) {
  const until = Date.now() + ms
  while (Date.now() < until) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(60_000) })
      if (r.status < 500) return true
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 750))
  }
  return false
}

// ---------- HTTP helpers ----------

async function call(url, init = {}, timeoutMs = 300_000) {
  const t0 = Date.now()
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) })
    const text = await res.text()
    let body = text
    try {
      body = JSON.parse(text)
    } catch {
      // keep text
    }
    return { status: res.status, body, ms: Date.now() - t0 }
  } catch (e) {
    return { status: 0, body: { error: e.name, message: e.message }, ms: Date.now() - t0 }
  }
}

const json = (body) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

function toP2(envelope) {
  return call(`${P2}/api/events`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-parity-secret': SECRET.webhook },
    body: JSON.stringify(envelope),
  })
}
const p2Events = (caseId) =>
  call(`${P2}/api/events?case_id=${encodeURIComponent(caseId)}`, { headers: { 'x-parity-secret': SECRET.webhook } })

/** Posts to our inbox as Person 1 would have to: HMAC-SHA256 of the raw body with PARITY_KEY_P1. */
function toP3AsPerson1(envelope) {
  const body = JSON.stringify(envelope)
  const sig = `sha256=${createHmac('sha256', SECRET.p1).update(body).digest('hex')}`
  return call(`${P3}/api/events`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-parity-signature': sig }, body })
}
const p3Events = (caseId) => call(`${P3}/api/cases/${encodeURIComponent(caseId)}/events`)

const now = () => new Date().toISOString()
const env1 = (caseId, kind, key, data) => ({ version: '1.0', event_id: `${kind}:${key}`, case_id: caseId, run_id: 'R1', kind, owner: 1, at: now(), data })
const env3 = (caseId, attempt, kind, data) => ({ version: '1.0', event_id: `p3:${caseId}:${attempt}:${kind}`, case_id: caseId, run_id: 'R1', kind, owner: 3, at: now(), data })

const RUN_REQUESTED = {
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
}

function claim(caseId, threadRef, attempt, parent) {
  return env3(caseId, attempt, 'repair.claimed', {
    thread_ref: threadRef,
    attempt,
    operator: 'parity-remediation',
    source_revision: 'B1',
    fingerprint: 'luma|offer|LUMA-100|holiday|US|new|agent_quote',
    claim_ref: `board:${threadRef}`,
    attempt_reason: parent ? 'retry_after_failed_retest' : 'initial',
    ...(parent ? { parent_attempt: parent } : {}),
    origin: parent ? 'factory' : 'seeded_by_team',
  })
}

function preview(caseId, threadRef, attempt, revision, isolatedTarget, storeUrl) {
  return env3(caseId, attempt, 'preview.ready', {
    thread_ref: threadRef,
    attempt,
    source_revision: 'B1',
    preview_revision: revision,
    isolated_target: isolatedTarget,
    changed_scope: 'Isolated agent quote promotion calculation only',
    artifact_ref: `local:diff:${attempt}`,
    rollback_ref: `local:discard:${revision}`,
    parent_run_id: 'R1',
    targets: {
      browser: { url: `${storeUrl}/sample-store` },
      agent_tool: { url: `${storeUrl}/api/sample-store/quote`, method: 'POST' },
    },
  })
}

/** One line per cohort: what each path quoted. */
function observedSummary(data) {
  const o = data?.observed ?? {}
  return Object.entries(o)
    .map(([c, x]) => `${c}: browser ${x?.browser?.line_cents ?? 'null'}+${x?.browser?.shipping_cents ?? '-'} / agent ${x?.agent_tool?.line_cents ?? 'null'}+${x?.agent_tool?.shipping_cents ?? '-'}`)
    .join('; ')
}

const latestOf = (events, kind, pred = () => true) => events.filter((e) => e.kind === kind && pred(e.data ?? {})).at(-1)

// ---------- steps ----------

async function probeStores() {
  const expect = {
    B1: { new: { browser: 3199, agent: 3999 }, returning: { agent: 3999 } },
    P0: { new: { agent: 3199 }, returning: { agent: 3199 } },
    P1: { new: { agent: 3199 }, returning: { agent: 3999 } },
  }
  for (const rev of ['B1', 'P0', 'P1']) {
    const base = STORE_URL[rev]
    const row = { rev }
    // Person 1's contract (docs/sample-store-B1.md)
    for (const shopper of ['new', 'returning']) {
      const r = await call(`${base}/api/sample-store/quote`, json({ variant: 'LUMA-100', quantity: 1, shopper, market: 'US', currency: 'USD' }), 30_000)
      row[`p1api_${shopper}`] = r.status === 200 ? `${r.body.revision}:${r.body.quote?.line_cents}+${r.body.quote?.shipping_cents}` : `http ${r.status}`
    }
    const page = await call(`${base}/sample-store`, {}, 60_000)
    row.p1page = page.status === 200 ? (/Revision\s*(?:<!-- -->)?\s*([A-Z0-9]+)/.exec(page.body)?.[1] ?? 'no-revision-text') : `http ${page.status}`
    // Person 2's contract (docs/contracts/storefront.md)
    const product = await call(`${base}/products/luma-moisturizer?customer=new`, {}, 60_000)
    const meta = typeof product.body === 'string' ? /name="parity-revision" content="([^"]+)"/.exec(product.body)?.[1] : undefined
    row.p2page = product.status === 200 ? `meta=${meta ?? 'missing'}` : `http ${product.status}`
    for (const customer of ['new', 'returning']) {
      const r = await call(`${base}/api/agent/quote`, json({ variant: 'LUMA-100', quantity: 1, customer, market: 'US', currency: 'USD', shipping: 'standard' }), 30_000)
      row[`p2api_${customer}`] = r.status === 200 ? `${r.body.revision}:${r.body.line_cents}+${r.body.shipping_cents}` : `http ${r.status}`
    }
    log('store probe', row)

    // What the verifier needs is Person 2's contract; flag whether this store speaks it.
    const speaksP2 = row.p2page.startsWith('meta=') && !row.p2page.endsWith('missing') && !row.p2api_new.startsWith('http')
    const agentNew = STORES === 'mock' ? row.p2api_new : row.p1api_new
    const agentRet = STORES === 'mock' ? row.p2api_returning : row.p1api_returning
    const ok = agentNew.endsWith(`:${expect[rev].new.agent}+0`) && agentRet.startsWith(`${rev}:${expect[rev].returning.agent}`)
    record(`store ${rev}: serves revision ${rev} with the seeded agent quote`, ok ? 'PASS' : 'BREAK', `new ${agentNew}, returning ${agentRet}`)
    // Person 2's shoppers follow Person 1's contract since 85def61 (/sample-store + /api/sample-store/quote).
    const speaksP1 = row.p1page === rev && row.p1api_new.startsWith(`${rev}:`)
    if (STORES === 'mock') record(`store ${rev}: mock store speaks the old /products + /api/agent/quote contract`, speaksP2 ? 'INFO' : 'INFO', `product page ${row.p2page}`)
    else record(`store ${rev}: speaks Person 1's documented contract (what Person 2's shoppers use)`, speaksP1 ? 'PASS' : 'BREAK', `/sample-store revision ${row.p1page}, /api/sample-store/quote ${row.p1api_new}`)
  }
}

async function mainCase(caseId) {
  // 1. run.requested (Person 1 would send this; Person 1 has no live transport yet, so the harness does)
  const rr = env1(caseId, 'run.requested', `${caseId}-e2e`, RUN_REQUESTED)
  const sent = await toP2(rr)
  log('P2 <- run.requested', { http: sent.status, ms: sent.ms, body: sent.body })
  if (WITH_P3) {
    const r3 = await toP3AsPerson1(rr)
    record('P3 inbox accepts run.requested signed with PARITY_KEY_P1', r3.status === 200 ? 'PASS' : 'BREAK', { http: r3.status, body: r3.body })
  }
  const ev = await p2Events(caseId)
  const events = ev.body?.events ?? []
  const checked = latestOf(events, 'run.checked')
  if (!checked) {
    record('P2 run.checked for B1', 'BREAK', { http: sent.status, body: sent.body })
    return null
  }
  const d = checked.data
  record(
    'P2 run.checked for B1 is fail/missing_promotion',
    d.status === 'fail' && d.reason === 'missing_promotion' ? 'PASS' : 'BREAK',
    `status=${d.status} reason=${d.reason} control=${d.control_status} | ${observedSummary(d)} | errors=${JSON.stringify(sent.body?.errors ?? [])}`,
  )
  const issue = latestOf(events, 'issue.opened')
  record('P2 issue.opened on the memory Board', issue ? 'PASS' : 'BREAK', issue ? `thread_ref=${issue.data.thread_ref} fingerprint=${issue.data.fingerprint}` : 'no issue.opened (needs a stable fail)')
  if (WITH_P3) {
    const mine = await p3Events(caseId)
    const kinds = (mine.body?.events ?? []).map((e) => e.kind)
    record('P3 inbox received run.checked + issue.opened from P2 (PARITY_SUBSCRIBERS)', kinds.includes('run.checked') && (issue ? kinds.includes('issue.opened') : true) ? 'PASS' : 'BREAK', { kinds })
  }
  if (!issue) return null
  const thread = issue.data.thread_ref

  // 2. Attempt A1 -> seeded P0
  const c1 = await toP2(claim(caseId, thread, 'A1'))
  record('P2 accepts repair.claimed A1', c1.status === 202 && c1.body?.result === 'accepted' ? 'PASS' : 'BREAK', { http: c1.status, body: c1.body })
  const pv0 = await toP2(preview(caseId, thread, 'A1', 'P0', 'sample:preview:P0', STORE_URL.P0))
  log('P2 <- preview.ready A1/P0', { http: pv0.status, ms: pv0.ms, body: pv0.body })
  let all = (await p2Events(caseId)).body?.events ?? []
  const r0 = latestOf(all, 'retest.checked', (x) => x.attempt === 'A1')
  record(
    'P2 retest of P0 fails on the returning control (overbroad_promotion)',
    r0 && r0.data.status === 'fail' && r0.data.control_status === 'fail' ? 'PASS' : 'BREAK',
    r0 ? `status=${r0.data.status} reason=${r0.data.reason} control=${r0.data.control_status} | ${observedSummary(r0.data)}` : { http: pv0.status, body: pv0.body },
  )

  // 3. Attempt A2 -> Factory fix P1
  const c2 = await toP2(claim(caseId, thread, 'A2', 'A1'))
  record('P2 accepts repair.claimed A2 after A1 was retested', c2.status === 202 && c2.body?.result === 'accepted' ? 'PASS' : 'BREAK', { http: c2.status, body: c2.body })
  const pv1 = await toP2(preview(caseId, thread, 'A2', 'P1', 'sample:preview:P1', STORE_URL.P1))
  log('P2 <- preview.ready A2/P1', { http: pv1.status, ms: pv1.ms, body: pv1.body })
  all = (await p2Events(caseId)).body?.events ?? []
  const r1 = latestOf(all, 'retest.checked', (x) => x.attempt === 'A2')
  record(
    'P2 retest of P1 passes (verified_for_tested_scope)',
    r1 && r1.data.status === 'pass' && r1.data.control_status === 'pass' ? 'PASS' : 'BREAK',
    r1 ? `status=${r1.data.status} reason=${r1.data.reason} control=${r1.data.control_status} | ${observedSummary(r1.data)}` : { http: pv1.status, body: pv1.body },
  )

  // 4. Merchant decision
  const dec = env1(caseId, 'decision.recorded', `${caseId}-e2e-approve`, {
    reviewer: 'sample:merchant',
    attempt: 'A2',
    preview_revision: 'P1',
    decision: 'approve_for_release_review',
    production_changed: false,
  })
  const d2 = await toP2(dec)
  const state = (await p2Events(caseId)).body?.state
  record('P2 accepts decision.recorded for the verified P1', d2.status === 202 && d2.body?.result === 'accepted' ? 'PASS' : 'BREAK', { http: d2.status, body: d2.body, state })
  if (WITH_P3) {
    const d3 = await toP3AsPerson1(dec)
    // Our log never saw A2's claim/preview (the harness posted those to P2 only), so a quarantine here is expected.
    record('P3 inbox takes decision.recorded signed with PARITY_KEY_P1', d3.status === 200 ? 'PASS' : d3.status === 202 ? 'INFO' : 'BREAK', { http: d3.status, body: d3.body, note: 'quarantine expected: harness did not run our workflow' })
    const mine = await p3Events(caseId)
    log('P3 case log kinds', (mine.body?.events ?? []).map((e) => `${e.kind}${e.data?.attempt ? `/${e.data.attempt}` : ''}`))
  }
  return thread
}

/**
 * Probes the known Person 2 risks after the main walk.
 * - A second case (a rehearsal) with the same defect: does P2 open an issue our workflow can start on?
 * - Risks (b) and (c) on the main case, with fresh attempts A3/A4 so the main verdicts stay intact.
 */
async function riskProbes(caseId, thread) {
  const rehearsal = `${caseId}-REHEARSAL`
  const rr = await toP2(env1(rehearsal, 'run.requested', `${rehearsal}-e2e`, RUN_REQUESTED))
  const reEvents = (await p2Events(rehearsal)).body?.events ?? []
  record(
    'second case with the same defect gets its own issue.opened (rehearsal / re-run)',
    latestOf(reEvents, 'issue.opened') ? 'PASS' : 'BREAK',
    { emitted: rr.body?.emitted, run_checked: latestOf(reEvents, 'run.checked')?.data?.status },
  )

  // Risk (c): our scope gate rejected A3 before any preview existed; A4 claims the same thread.
  const c3 = await toP2(claim(caseId, thread, 'A3', 'A2'))
  log('P2 <- repair.claimed A3', { http: c3.status, body: c3.body })
  // What our workflow emits when the scope gate refuses A3 (repair.rejected). Today we do not forward
  // this kind to P2 (lib/integrations/person2.ts FORWARDED_KINDS), because P2's ledger rejects unknown kinds.
  const rj = await toP2(env3(caseId, 'A3', 'repair.rejected', { thread_ref: thread, attempt: 'A3', reason: 'scope_gate', violations: [], message: 'e2e probe: patch touched lib/store/policy.ts' }))
  record('risk (c): P2 accepts repair.rejected to close a claim that will never get a preview', rj.status === 202 && rj.body?.result === 'accepted' ? 'PASS' : 'BREAK', { http: rj.status, body: rj.body })
  const c4 = await toP2(claim(caseId, thread, 'A4', 'A3'))
  record(
    'risk (c): P2 accepts a newer claim when the previous attempt stalled without a preview',
    c4.status === 202 && c4.body?.result === 'accepted' ? 'PASS' : 'BREAK',
    { http: c4.status, body: c4.body },
  )

  // Risk (b): real previews arrive as immutable https deployment URLs, never as PARITY_TARGETS refs.
  const url = PREVIEW_PROBE_URL
  const at = c4.status === 202 ? 'A4' : 'A3'
  const pv = await toP2(preview(caseId, thread, at, url === REMOTE_B1 ? 'B1' : 'P1', url, url))
  const all = (await p2Events(caseId)).body?.events ?? []
  const r = latestOf(all, 'retest.checked', (x) => x.attempt === at)
  record(
    'risk (b): P2 shops a preview sent as an https deployment URL',
    r && r.data.status !== 'blocked' ? 'PASS' : 'BREAK',
    r ? `url=${url} status=${r.data.status} reason=${r.data.reason} coverage=${JSON.stringify(r.data.coverage)} | ${observedSummary(r.data)}` : { http: pv.status, body: pv.body },
  )
}

// ---------- main ----------

async function main() {
  log(`Parity local e2e: stores=${STORES} agent=${AGENT} p3=${WITH_P3} b1=${STORE_URL.B1} team=${TEAM}`)
  log(`logs: ${LOGS}`)
  if (AGENT === 'gateway' && !process.env.AI_GATEWAY_API_KEY) throw new Error('E2E_AGENT=gateway needs AI_GATEWAY_API_KEY in your shell')
  for (const [k, d] of Object.entries(DIR)) {
    if (!existsSync(join(d, 'node_modules'))) throw new Error(`${k}: ${d} is missing or has no node_modules (see README setup)`)
  }

  // Stores
  if (STORES === 'mock') {
    for (const rev of ['B1', 'P0', 'P1']) start(`store-${rev}`, DIR.p2, ['scripts/mock-store.ts', rev, String(PORT[rev])], baseEnv())
  } else {
    const plan = REMOTE_B1 ? { P0: DIR.storeP0, P1: DIR.storeP1 } : { B1: DIR.p1, P0: DIR.storeP0, P1: DIR.storeP1 }
    for (const [rev, cwd] of Object.entries(plan)) {
      const env = baseEnv(rev === 'B1' ? {} : { NEXT_PUBLIC_STORE_REVISION: rev })
      if (!buildIfNeeded(`store-${rev}`, cwd, env)) throw new Error(`build of store ${rev} failed; see ${LOGS}`)
      start(`store-${rev}`, cwd, [nextBin(cwd), 'start', '-p', String(PORT[rev])], env)
    }
  }
  for (const rev of ['B1', 'P0', 'P1']) {
    if (!(await waitReady(rev === 'B1' && REMOTE_B1 ? `${REMOTE_B1}/api/sample-store` : STORE_URL[rev]))) throw new Error(`store ${rev} did not start; see ${LOGS}/store-${rev}.log`)
  }
  await probeStores()

  // Person 3 (dev server: the inbox and case log only; workflow steps need Board/Factory/Vercel)
  if (WITH_P3) {
    start('p3-remediation', DIR.p3, [nextBin(DIR.p3), 'dev', '-p', String(PORT.p3)], baseEnv({
      PERSON2_URL: `${P2}/api/events`,
      PERSON2_WEBHOOK_SECRET: SECRET.webhook,
      PARITY_KEY_P1: SECRET.p1,
      PARITY_KEY_P2: SECRET.p2,
      PARITY_KEY_P3: SECRET.p3,
      CLAIM_SECRET: SECRET.claim,
    }))
    if (!(await waitReady(`${P3}/api/cases/warmup/events`, 240_000))) throw new Error(`P3 did not start; see ${LOGS}/p3-remediation.log`)
  }

  // Person 2
  const p2env = baseEnv({
    PARITY_WEBHOOK_SECRET: SECRET.webhook,
    PARITY_BOARD: 'memory',
    PARITY_PREVIEW_HOST_SUFFIX: PREVIEW_HOST_SUFFIX,
    PARITY_EVIDENCE_DIR: join(LOGS, 'evidence'),
    PARITY_TARGETS: JSON.stringify({ 'sample:luma:B1': STORE_URL.B1, 'sample:preview:P0': STORE_URL.P0, 'sample:preview:P1': STORE_URL.P1 }),
    PARITY_SUBSCRIBERS: WITH_P3 ? `${P3}/api/events` : '',
    ...(AGENT === 'scripted'
      ? { PARITY_AGENT_MODEL: 'e2e/scripted-faithful-agent', NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --import=${pathToFileURL(join(HERE, 'scripted-agent.mjs')).href}`.trim() }
      : { AI_GATEWAY_API_KEY: process.env.AI_GATEWAY_API_KEY }),
  })
  if (!buildIfNeeded('p2', DIR.p2, p2env)) throw new Error(`build of P2 failed; see ${LOGS}`)
  start('p2-verifier', DIR.p2, [nextBin(DIR.p2), 'start', '-p', String(PORT.p2)], p2env)
  if (!(await waitReady(`${P2}/api/events?case_id=warmup`))) throw new Error(`P2 did not start; see ${LOGS}/p2-verifier.log`)

  const thread = await mainCase('LUMA-01')
  if (WITH_RISKS && thread) await riskProbes('LUMA-01', thread)
}

let failed = false
try {
  await main()
} catch (e) {
  failed = true
  record('harness', 'BREAK', e.message)
} finally {
  if (!KEEP) stopAll()
  else log('E2E_KEEP=1: services left running')
}

const breaks = results.filter((r) => r.status === 'BREAK')
const table = ['| Step | Result | Detail |', '|---|---|---|', ...results.map((r) => `| ${r.step} | ${r.status} | ${String(typeof r.detail === 'string' ? r.detail : JSON.stringify(r.detail ?? '')).replace(/\|/g, '/').slice(0, 400)} |`)]
writeFileSync(join(LOGS, 'results.md'), `# e2e ${STORES}/${AGENT} ${stamp}\n\n${table.join('\n')}\n`)
writeFileSync(join(LOGS, 'results.json'), JSON.stringify(results, null, 2))
log(`\n${breaks.length} break(s), ${results.filter((r) => r.status === 'PASS').length} pass. Results: ${join(LOGS, 'results.md')}`)
transcript.end()
process.exitCode = failed || breaks.length ? 1 : 0
