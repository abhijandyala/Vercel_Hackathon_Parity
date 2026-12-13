/**
 * The inbox wired to the real world: HMAC keys, the Blob event log, the reducer and
 * the Workflow runtime. Routes import `liveInboxDeps()`; tests use `inbox.ts` directly.
 */
import { resumeHook, start } from 'workflow/api'
import { HookConflictError, HookNotFoundError } from 'workflow/errors'
import { parseEvent } from '@/lib/domain/contract'
import { nowUtc } from '@/lib/domain/ids'
import { reduce } from '@/lib/domain/reducer'
import { initialState } from '@/lib/domain/state'
import { verifySignature } from '@/lib/integrations/signing'
import { repairCase } from '@/workflows/repair'
import { applyEffects } from './case'
import { eventStore } from './events'
import type { InboxDeps } from './inbox'

export function liveInboxDeps(): InboxDeps {
  return {
    verify: (raw, header, writer) => verifySignature(raw, header, writer),
    parse: parseEvent,
    store: eventStore(),
    initialState,
    reduce: (state, event, opts) => reduce(state, event, opts),
    now: nowUtc,
    applyEffects,
    async startRepair(event, token) {
      try {
        const run = await start(repairCase, [event], { hook: { token } })
        return { runId: run.runId, duplicate: false }
      } catch (error) {
        if (HookConflictError.is(error)) return { runId: error.conflictingRunId ?? 'unknown', duplicate: true }
        throw error
      }
    },
    async resume(token, payload) {
      try {
        const hook = await resumeHook(token, payload)
        return { runId: hook.runId }
      } catch (error) {
        if (HookNotFoundError.is(error)) return null
        throw error
      }
    },
  }
}
