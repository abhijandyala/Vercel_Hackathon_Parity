/** Repair artifacts (diffs, PR JSON) live under the public sample tenant only. */
export const ARTIFACT_TENANT = 'sample'

export const artifactBase = (caseId: string, attempt: string) =>
  `artifacts/${ARTIFACT_TENANT}/${encodeURIComponent(caseId)}/${encodeURIComponent(attempt)}`

/** The public route that serves a stored artifact path (`artifacts/...` → `/api/artifacts/...`). */
export const artifactUrl = (path: string) => `/api/${path}`
