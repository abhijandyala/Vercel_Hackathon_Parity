import type { DiffFile } from '@/app/components/Diff'

const PR_URL = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)(?:[/?#].*)?$/

export type PrFilesResult = { ok: true; files: DiffFile[] } | { ok: false; reason: string }

/**
 * Public PR files from GitHub's REST API (GET /repos/{owner}/{repo}/pulls/{n}/files).
 * The repair fork is public, so no token is needed; GITHUB_TOKEN is used when set to avoid
 * the 60 requests/hour anonymous limit. Cached for 2 minutes because a PR's files rarely change.
 */
export async function getPrFiles(prUrl: string): Promise<PrFilesResult> {
  const m = PR_URL.exec(prUrl)
  if (!m) return { ok: false, reason: 'PR link is not a github.com pull request URL' }
  const [, owner, repo, num] = m
  const token = process.env.GITHUB_TOKEN
  try {
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/pulls/${num}/files?per_page=100`, {
      headers: {
        accept: 'application/vnd.github+json',
        'user-agent': 'parity-trace',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      next: { revalidate: 120 },
    })
    if (!res.ok) return { ok: false, reason: `GitHub answered HTTP ${res.status}` }
    const body: unknown = await res.json()
    if (!Array.isArray(body)) return { ok: false, reason: 'Unexpected GitHub response' }
    const files: DiffFile[] = body.flatMap((f) => {
      if (!f || typeof f !== 'object' || typeof f.filename !== 'string') return []
      return [
        {
          path: f.filename,
          status: typeof f.status === 'string' ? f.status : undefined,
          additions: typeof f.additions === 'number' ? f.additions : undefined,
          deletions: typeof f.deletions === 'number' ? f.deletions : undefined,
          patch: typeof f.patch === 'string' ? f.patch : undefined,
        },
      ]
    })
    return { ok: true, files }
  } catch {
    return { ok: false, reason: 'GitHub unreachable' }
  }
}
