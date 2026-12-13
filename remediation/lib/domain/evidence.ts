/**
 * The evidence-complete rule agreed with Person 2 (handoff section 7):
 * - every planned cohort (each key of `expected`) × path (browser, agent_tool) has an
 *   observed quote, and each cohort carries evidence refs (at least one per path);
 * - coverage.completed == coverage.planned;
 * - coverage.blocked == 0.
 * A pass that isn't complete never reaches Sarah for review.
 */

export const PATHS = ['browser', 'agent_tool'] as const

type RetestLike = {
  expected: Record<string, unknown>
  observed: Record<string, { browser?: unknown; agent_tool?: unknown; evidence_refs?: string[] } | undefined>
  coverage: { planned: number; completed: number; blocked: number }
}

/** Human-readable gaps; empty when the evidence is complete. */
export function missingEvidence(retestData: RetestLike): string[] {
  const gaps: string[] = []
  const cohorts = Object.keys(retestData.expected ?? {})
  if (cohorts.length === 0) gaps.push('no planned cohorts')
  for (const cohort of cohorts) {
    const obs = retestData.observed?.[cohort]
    if (!obs) {
      gaps.push(`${cohort}: not observed`)
      continue
    }
    for (const path of PATHS) {
      if (obs[path] === undefined) gaps.push(`${cohort}.${path}: not observed`)
    }
    const refs = (obs.evidence_refs ?? []).filter((r) => typeof r === 'string' && r.length > 0)
    if (refs.length < PATHS.length) gaps.push(`${cohort}: ${refs.length} evidence refs for ${PATHS.length} paths`)
  }
  const cov = retestData.coverage
  if (!cov) {
    gaps.push('coverage missing')
  } else {
    if (cov.completed !== cov.planned) gaps.push(`coverage: completed ${cov.completed} of planned ${cov.planned}`)
    if (cov.blocked !== 0) gaps.push(`coverage: ${cov.blocked} blocked`)
  }
  return gaps
}

export function isEvidenceComplete(retestData: RetestLike): boolean {
  return missingEvidence(retestData).length === 0
}
