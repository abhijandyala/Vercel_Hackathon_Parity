import { DiffView, type DiffFile } from '@/app/components/Diff'
import { StatusPill } from '@/app/components/status'
import { getPrFiles } from '../_lib/github'
import { str, type Json } from '../_lib/trace'

function filesFromGate(files: Json[]): DiffFile[] {
  return files.flatMap((f) => {
    const path = str(f.path)
    if (!path) return []
    return [
      {
        path,
        status: str(f.status),
        additions: typeof f.additions === 'number' ? f.additions : undefined,
        deletions: typeof f.deletions === 'number' ? f.deletions : undefined,
        patch: str(f.patch),
      },
    ]
  })
}

/**
 * Inline diff for one attempt. Uses the patch the scope gate recorded when present,
 * otherwise the public PR files from GitHub. Rendered inside <Suspense> by the caller.
 */
export async function ChangeDiff({ gateFiles, prUrl }: { gateFiles: Json[]; prUrl: string | undefined }) {
  const recorded = filesFromGate(gateFiles)
  if (recorded.some((f) => f.patch)) {
    return <DiffView files={recorded} source="scope-gate record" />
  }
  if (!prUrl) {
    return (
      <p className="small">
        <StatusPill status="unavailable" /> No pull request was recorded for this attempt.
      </p>
    )
  }
  const result = await getPrFiles(prUrl)
  if (!result.ok) {
    return (
      <p className="small">
        <StatusPill status="unavailable" /> Diff could not be loaded ({result.reason}). Use the PR link above.
      </p>
    )
  }
  return <DiffView files={result.files} source="GitHub pull request files" />
}
