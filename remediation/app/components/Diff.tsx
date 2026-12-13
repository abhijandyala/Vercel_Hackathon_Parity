import { StatusPill } from './status'

export type DiffFile = {
  path: string
  status?: string
  additions?: number
  deletions?: number
  patch?: string
}

function lineClass(line: string): string | undefined {
  if (line.startsWith('@@')) return 'hunk'
  if (line.startsWith('+')) return 'add'
  if (line.startsWith('-')) return 'del'
  return undefined
}

/** Unified-diff view. The +/- prefixes stay in the text so the change reads without color. */
export function DiffView({ files, source }: { files: DiffFile[]; source: string }) {
  if (files.length === 0) {
    return (
      <p className="small">
        <StatusPill status="unavailable" /> No changed files were reported.
      </p>
    )
  }
  return (
    <div>
      <p className="xs muted">
        {files.length} {files.length === 1 ? 'file' : 'files'} changed · source: {source}
      </p>
      {files.map((f) => (
        <details key={f.path} className="diff-file" open={files.length <= 2}>
          <summary>
            <code>{f.path}</code>
            {f.status ? <span className="muted xs">{f.status}</span> : null}
            {typeof f.additions === 'number' ? <span className="add-count">+{f.additions}</span> : null}
            {typeof f.deletions === 'number' ? <span className="del-count">−{f.deletions}</span> : null}
          </summary>
          {f.patch ? (
            <pre className="diff" aria-label={`Diff of ${f.path}`}>
              {f.patch.split('\n').map((line, i) => (
                <span key={i} className={lineClass(line)}>
                  {line || ' '}
                </span>
              ))}
            </pre>
          ) : (
            <p className="small" style={{ padding: '0.5rem 0.75rem', margin: 0 }}>
              <StatusPill status="unavailable" /> Patch text not provided (binary or too large).
            </p>
          )}
        </details>
      ))}
    </div>
  )
}
