/**
 * Validates Sarah's decision (decision.recorded, owner 1) against the case state.
 * PRD pages 9-10: approval means permission to proceed to human release review only,
 * and it must name the current, verified, unretired preview revision.
 *
 * Checks run in this order; the first failure is the reason code.
 */
import { decisionValue, type EventOf } from './contract'
import { findAttempt, type CaseState } from './state'

export type DecisionReason =
  | 'bad_decision'
  | 'already_decided'
  | 'revision_mismatch'
  | 'revision_not_current'
  | 'preview_retired'
  | 'preview_expired'
  | 'not_verified'
  | 'verification_incomplete'
  | 'production_changed'

export type DecisionValidation =
  | { outcome: 'accepted'; reason_code?: undefined }
  | { outcome: 'rejected'; reason_code: DecisionReason }

const ms = (iso: string) => Date.parse(iso)

export function validateDecision(
  state: CaseState,
  decisionEvent: EventOf<'decision.recorded'>,
  now: string,
): DecisionValidation {
  const reject = (reason_code: DecisionReason): DecisionValidation => ({ outcome: 'rejected', reason_code })
  const d = decisionEvent.data

  // 1. decision enum valid
  if (!decisionValue.safeParse(d.decision).success) return reject('bad_decision')

  // 1b. the case already has an accepted final decision (approve or reject); a later
  //     decision cannot replace it (PRD p9: a reject invalidates pending approvals).
  if (state.decision) return reject('already_decided')

  // 2. (attempt, preview_revision) exist and match
  const attempt = findAttempt(state, d.attempt)
  if (!attempt || !attempt.preview || attempt.preview.preview_revision !== d.preview_revision) {
    return reject('revision_mismatch')
  }

  // 3. current attempt
  if (state.current_attempt !== attempt.attempt) return reject('revision_not_current')

  // 4. preview not retired / expired
  if (attempt.preview.retired) return reject('preview_retired')
  if (attempt.preview.expires_at && ms(attempt.preview.expires_at) <= ms(now)) return reject('preview_expired')

  // 5. verified by a complete pass that precedes the decision
  const v = attempt.verdict
  if (!v || v.status !== 'pass' || v.control_status !== 'pass') return reject('not_verified')
  if (!v.complete) return reject('verification_incomplete')
  if (!(ms(decisionEvent.at) > ms(v.at))) return reject('not_verified')
  if (d.retest_run_id && d.retest_run_id !== v.run_id) return reject('not_verified')

  // 6. production must not have changed
  if (d.production_changed !== false) return reject('production_changed')

  return { outcome: 'accepted' }
}
