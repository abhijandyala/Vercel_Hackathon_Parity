/**
 * Deterministic identifiers for events Person 3 emits, plus attempt/revision naming.
 * Attempt A<n> always gets preview revision P<n-1> (A1 → P0, A2 → P1, ...).
 */

/**
 * `p3:{case}:{attempt}:{kind}`. Pass `discriminator` only for kinds that can occur
 * more than once per attempt (e.g. one `decision.validated` per decision event):
 * the id becomes `p3:{case}:{attempt}:{kind}:{discriminator}`.
 */
export function p3EventId(caseId: string, attempt: string, kind: string, discriminator?: string): string {
  const base = `p3:${caseId}:${attempt}:${kind}`
  return discriminator ? `${base}:${discriminator}` : base
}

/** Current time as a UTC ISO string (`...Z`). Use only outside the pure reducer. */
export function nowUtc(): string {
  return new Date().toISOString()
}

export function attemptId(index: number): string {
  return `A${index}`
}

/** `A2` → 2. Returns NaN for anything that isn't `A<positive int>`. */
export function attemptIndex(attempt: string): number {
  const m = /^A([1-9]\d*)$/.exec(attempt)
  return m ? Number(m[1]) : Number.NaN
}

/** Preview revision for an attempt: A<n> → P<n-1>. */
export function previewRevisionFor(attempt: string): string {
  const n = attemptIndex(attempt)
  return Number.isNaN(n) ? `P?` : `P${n - 1}`
}
