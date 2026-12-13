/**
 * Vercel REST calls for the store project (`STORE_PROJECT_ID`) in team `VERCEL_TEAM_ID`, with
 * `VERCEL_API_TOKEN` as a Bearer token. Endpoints checked against the Vercel OpenAPI (Context7,
 * 2026-12-13): POST /v10/projects/{idOrName}/env?upsert=true, GET /v7/deployments,
 * GET /v13/deployments/{idOrUrl}. POST /v13/deployments (git source `{type:'github', repoId, ref, sha}`,
 * `meta`, `project`, query `forceNew=1`) and the list filter `meta-<key>=<value>` checked against the
 * installed @vercel/sdk 1.28 types (CreateDeploymentRequestBody / GitSource2, deploymentsGetDeployments).
 */
import { failFromResponse, optionalEnv, requireEnv } from './env'

const API = 'https://api.vercel.com'

export type ReadyState = 'BLOCKED' | 'BUILDING' | 'CANCELED' | 'DELETED' | 'ERROR' | 'INITIALIZING' | 'QUEUED' | 'READY'

export type Deployment = {
  id: string
  /** Immutable deployment URL, `https://<name>-<hash>.vercel.app`. */
  url: string
  readyState: ReadyState
  target: string | null
}

async function api(path: string, init: RequestInit = {}, query: Record<string, string> = {}): Promise<unknown> {
  const q = new URLSearchParams({ ...query, teamId: requireEnv('VERCEL_TEAM_ID') })
  const res = await fetch(`${API}${path}?${q}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${requireEnv('VERCEL_API_TOKEN')}`,
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    },
    signal: init.signal ?? AbortSignal.timeout(15_000),
  })
  if (!res.ok) await failFromResponse('vercel', res)
  return res.json()
}

const httpsUrl = (host: string) => (host.startsWith('https://') ? host : `https://${host}`)

/**
 * Sets `key` = `value` on the store project for preview deployments of `branch` only, creating it
 * or updating it in place (`upsert=true`). Encrypted. A later push to the branch picks it up.
 */
export async function setBranchEnv(branch: string, key: string, value: string): Promise<{ id?: string }> {
  const project = requireEnv('STORE_PROJECT_ID')
  const body = { key, value, type: 'encrypted', target: ['preview'], gitBranch: branch }
  const res = (await api(
    `/v10/projects/${encodeURIComponent(project)}/env`,
    { method: 'POST', body: JSON.stringify(body) },
    { upsert: 'true' },
  )) as { created?: { id?: string } | { id?: string }[]; failed?: { error: { code: string; message: string } }[] }
  if (res.failed && res.failed.length > 0) {
    const e = res.failed[0].error
    throw new Error(`vercel env ${key} for ${branch} failed: ${e.code}: ${e.message}`)
  }
  const created = Array.isArray(res.created) ? res.created[0] : res.created
  return { id: created?.id }
}

type RawListed = {
  uid: string
  url: string | null
  readyState: ReadyState
  readySubstate?: string
  target?: string | null
  created: number
  meta?: Record<string, string>
}

function toDeployment(d: { uid?: string; id?: string; url: string; readyState: ReadyState; target?: string | null }): Deployment {
  return { id: (d.uid ?? d.id)!, url: httpsUrl(d.url), readyState: d.readyState, target: d.target ?? null }
}

/** The newest store-project deployment built from commit `sha`, or null when none exists yet. */
export async function findDeploymentForSha(sha: string): Promise<Deployment | null> {
  const res = (await api('/v7/deployments', {}, {
    projectId: requireEnv('STORE_PROJECT_ID'),
    sha,
    limit: '10',
  })) as { deployments: RawListed[] }
  const found = res.deployments
    .filter((d) => d.url !== null)
    .sort((a, b) => b.created - a.created)[0]
  return found ? toDeployment({ ...found, url: found.url! }) : null
}

export async function getDeployment(id: string): Promise<Deployment> {
  const d = (await api(`/v13/deployments/${encodeURIComponent(id)}`)) as {
    id: string
    url: string
    readyState: ReadyState
    target?: string | null
  }
  return toDeployment(d)
}

const TERMINAL_FAIL: ReadyState[] = ['ERROR', 'CANCELED', 'DELETED', 'BLOCKED']

export class DeploymentFailedError extends Error {
  constructor(readonly deployment: Deployment) {
    super(`deployment ${deployment.id} ended ${deployment.readyState}`)
    this.name = 'DeploymentFailedError'
  }
}

export class DeploymentTimeoutError extends Error {
  constructor(readonly deploymentId: string, readonly lastState: ReadyState | undefined) {
    super(`deployment ${deploymentId} not READY in time (last ${lastState ?? 'unknown'})`)
    this.name = 'DeploymentTimeoutError'
  }
}

/**
 * Polls until the deployment is READY and returns it. Throws DeploymentFailedError on
 * ERROR/CANCELED/DELETED/BLOCKED, DeploymentTimeoutError after `timeoutMs`.
 * Inside a durable workflow, prefer one `getDeployment` per step with `sleep` between.
 */
export async function waitReady(deploymentId: string, timeoutMs = 10 * 60_000, intervalMs = 5_000): Promise<Deployment> {
  const deadline = Date.now() + timeoutMs
  let last: ReadyState | undefined
  for (;;) {
    const d = await getDeployment(deploymentId)
    last = d.readyState
    if (d.readyState === 'READY') return d
    if (TERMINAL_FAIL.includes(d.readyState)) throw new DeploymentFailedError(d)
    if (Date.now() + intervalMs > deadline) throw new DeploymentTimeoutError(deploymentId, last)
    await new Promise((r) => setTimeout(r, intervalMs))
  }
}

/**
 * The store project's current production deployment: the newest READY production deployment that
 * isn't STAGED (a staged one doesn't serve production). Null when there's none.
 */
export async function productionDeployment(): Promise<Deployment | null> {
  const res = (await api('/v7/deployments', {}, {
    projectId: requireEnv('STORE_PROJECT_ID'),
    target: 'production',
    state: 'READY',
    limit: '10',
  })) as { deployments: RawListed[] }
  const found = res.deployments
    .filter((d) => d.url !== null && d.readySubstate !== 'STAGED')
    .sort((a, b) => b.created - a.created)[0]
  return found ? toDeployment({ ...found, url: found.url! }) : null
}

export async function productionDeploymentId(): Promise<string | null> {
  return (await productionDeployment())?.id ?? null
}

/** GitHub repository id of the store fork (cibarbia05/parity-luma-repairs). */
export const DEFAULT_STORE_REPO_ID = 1495503311
/** Project name for the deployment URL; `project` (STORE_PROJECT_ID) decides where it lands. */
export const STORE_PROJECT_NAME = 'parity-luma-repairs'

export function storeRepoId(): string | number {
  return optionalEnv('STORE_REPO_ID') ?? DEFAULT_STORE_REPO_ID
}

/** Labels Parity puts on the preview it builds for an attempt. */
export type ParityDeploymentMeta = { parityAttempt: string; parityRevision: string }

/** The newest store deployment of `sha` that Parity built for this attempt and revision, or null. */
export async function findParityDeployment(sha: string, meta: ParityDeploymentMeta): Promise<Deployment | null> {
  const res = (await api('/v7/deployments', {}, {
    projectId: requireEnv('STORE_PROJECT_ID'),
    sha,
    limit: '20',
    'meta-parityAttempt': meta.parityAttempt,
  })) as { deployments: RawListed[] }
  const found = res.deployments
    .filter(
      (d) =>
        d.url !== null &&
        d.meta?.parityAttempt === meta.parityAttempt &&
        d.meta?.parityRevision === meta.parityRevision,
    )
    .sort((a, b) => b.created - a.created)[0]
  return found ? toDeployment({ ...found, url: found.url! }) : null
}

/**
 * A fresh preview of `sha` on `branch`, built after the branch-scoped revision env was set, so it
 * reports the attempt's revision (the push's own auto-build may carry the default). Idempotent:
 * a retry reuses the deployment it already created for this sha and attempt.
 */
export async function createDeploymentForSha(
  branch: string,
  sha: string,
  meta: ParityDeploymentMeta,
): Promise<{ deployment: Deployment; created: boolean }> {
  const existing = await findParityDeployment(sha, meta)
  if (existing) return { deployment: existing, created: false }
  const body = {
    name: STORE_PROJECT_NAME,
    project: requireEnv('STORE_PROJECT_ID'),
    gitSource: { type: 'github', repoId: storeRepoId(), ref: branch, sha },
    meta: { parityAttempt: meta.parityAttempt, parityRevision: meta.parityRevision },
  }
  const d = (await api('/v13/deployments', { method: 'POST', body: JSON.stringify(body) }, { forceNew: '1' })) as {
    id: string
    url: string
    readyState: ReadyState
    target?: string | null
  }
  return { deployment: toDeployment(d), created: true }
}
