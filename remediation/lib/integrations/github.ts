/**
 * Reads the repair PRs on the public fork `cibarbia05/parity-luma-repairs` through GitHub's REST API.
 * Plain fetch. `GITHUB_TOKEN` is sent as a Bearer token when set (higher rate limit); otherwise
 * requests go unauthenticated, which works for a public repo.
 */
import { failFromResponse, optionalEnv } from './env'

export const REPO_OWNER = 'cibarbia05'
export const REPO_NAME = 'parity-luma-repairs'
const API = 'https://api.github.com'

export type PullRequest = {
  number: number
  state: 'open' | 'closed'
  merged: boolean
  headSha: string
  headRef: string
  body: string
  title: string
  htmlUrl: string
}

/** What the scope gate takes per file, plus GitHub's own status and whether the patch was withheld. */
export type PrFile = {
  path: string
  status: 'added' | 'modified' | 'removed' | 'renamed'
  patch: string
  previousPath?: string
  githubStatus: string
  /** GitHub omits `patch` for binary and very large diffs. The gate must treat this as unreviewable. */
  patchMissing: boolean
}

function headers(): Record<string, string> {
  const h: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'parity-remediation',
  }
  const token = optionalEnv('GITHUB_TOKEN')
  if (token) h.Authorization = `Bearer ${token}`
  return h
}

async function gh(path: string, timeoutMs = 15_000): Promise<unknown> {
  const res = await fetch(`${API}${path}`, { headers: headers(), signal: AbortSignal.timeout(timeoutMs) })
  if (!res.ok) await failFromResponse('github', res)
  return res.json()
}

type RawPull = {
  number: number
  state: 'open' | 'closed'
  merged_at: string | null
  title: string
  body: string | null
  html_url: string
  head: { sha: string; ref: string }
}

function toPull(p: RawPull): PullRequest {
  return {
    number: p.number,
    state: p.state,
    merged: p.merged_at !== null,
    headSha: p.head.sha,
    headRef: p.head.ref,
    body: p.body ?? '',
    title: p.title,
    htmlUrl: p.html_url,
  }
}

/** The newest PR (any state) whose head is `branch` on the fork, or null when there's none yet. */
export async function findPrForBranch(branch: string): Promise<PullRequest | null> {
  const q = new URLSearchParams({ head: `${REPO_OWNER}:${branch}`, state: 'all', per_page: '10' })
  const pulls = (await gh(`/repos/${REPO_OWNER}/${REPO_NAME}/pulls?${q}`)) as RawPull[]
  if (pulls.length === 0) return null
  const newest = pulls.reduce((a, b) => (b.number > a.number ? b : a))
  return toPull(newest)
}

export async function getPr(prNumber: number): Promise<PullRequest> {
  return toPull((await gh(`/repos/${REPO_OWNER}/${REPO_NAME}/pulls/${prNumber}`)) as RawPull)
}

export async function prBody(prNumber: number): Promise<string> {
  return (await getPr(prNumber)).body
}

export async function headSha(prNumber: number): Promise<string> {
  return (await getPr(prNumber)).headSha
}

type RawFile = { filename: string; status: string; patch?: string; previous_filename?: string }

const STATUS: Record<string, PrFile['status']> = {
  added: 'added',
  copied: 'added',
  removed: 'removed',
  renamed: 'renamed',
  modified: 'modified',
  changed: 'modified',
  unchanged: 'modified',
}

/** Every file the PR changes (paged, 100 at a time, up to GitHub's 3000-file cap). */
export async function getPrFiles(prNumber: number): Promise<PrFile[]> {
  const out: PrFile[] = []
  for (let page = 1; page <= 30; page++) {
    const batch = (await gh(
      `/repos/${REPO_OWNER}/${REPO_NAME}/pulls/${prNumber}/files?per_page=100&page=${page}`,
    )) as RawFile[]
    for (const f of batch) {
      out.push({
        path: f.filename,
        status: STATUS[f.status] ?? 'modified',
        patch: f.patch ?? '',
        ...(f.previous_filename ? { previousPath: f.previous_filename } : {}),
        githubStatus: f.status,
        patchMissing: f.patch === undefined,
      })
    }
    if (batch.length < 100) break
  }
  return out
}
