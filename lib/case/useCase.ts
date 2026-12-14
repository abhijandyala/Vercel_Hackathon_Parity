'use client'

import { useCallback, useEffect, useReducer, useState } from 'react'

import type { DecisionRecorded, RunRequested } from '@/lib/contract/schemas'
import type { EventFeed, FeedStatus, SendResult } from '@/lib/feed/feed'

import { emptyCase, reduceAll, reduceCase, type CaseState } from './reducer'

type Action = { type: 'message'; raw: unknown } | { type: 'resync'; raws: readonly unknown[] }

function caseReducer(state: CaseState, action: Action): CaseState {
  return action.type === 'message' ? reduceCase(state, action.raw) : reduceAll(state, action.raws)
}

/**
 * One case, fed by one feed. `initial` messages are applied before the first
 * render (so a server render already shows them); the feed's own delivery of
 * the same messages is then a no-op, because duplicates have no effect.
 * On a reconnect the authoritative snapshot is applied through the reducer,
 * so late or duplicate messages can never roll the view back.
 */
export function useCase(feed: EventFeed, caseId: string, initial: readonly unknown[] = []) {
  const [state, dispatch] = useReducer(caseReducer, undefined, () =>
    reduceAll(emptyCase(caseId), initial),
  )
  const [status, setStatus] = useState<FeedStatus>(feed.status())

  useEffect(() => {
    let previous: FeedStatus = feed.status()

    return feed.subscribe(
      (raw) => dispatch({ type: 'message', raw }),
      (next) => {
        if (previous === 'reconnecting' && next === 'connected') {
          feed.snapshot().then(
            (raws) => dispatch({ type: 'resync', raws }),
            () => setStatus('unavailable'),
          )
        }
        previous = next
        setStatus(next)
      },
    )
  }, [feed])

  const send = useCallback(
    (message: RunRequested | DecisionRecorded): Promise<SendResult> => feed.send(message),
    [feed],
  )

  return { state, status, provenance: feed.provenance(), send }
}
