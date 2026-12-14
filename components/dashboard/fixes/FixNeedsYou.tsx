'use client'

import { Bell, Check } from 'lucide-react'

import { useDashboard } from '@/components/dashboard/DashboardProvider'
import { IconDot, Tile } from '@/components/dashboard/ui/Tile'
import { approval, currentAttempt, decisions, issue } from '@/lib/case/selectors'
import type { CaseState } from '@/lib/case/reducer'

type Next = { text: string; note?: string; you: boolean }

/** The one thing this fix waits on, in a store owner's words. No internal codes. */
export function fixNext(state: CaseState): Next {
  if (approval(state).canApprove) {
    return {
      text: 'Your decision is needed',
      note: 'The fix passed an independent retest. Approve it, ask for changes or reject it.',
      you: true,
    }
  }
  const standing = decisions(state).standing
  if (standing?.data.decision === 'approve_for_release_review') {
    return {
      text: 'Nothing needs you',
      note: 'You approved the fix. It goes live when someone releases it.',
      you: false,
    }
  }
  if (standing) {
    return { text: 'Nothing needs you', note: 'A new fix is on the way.', you: false }
  }
  if (!issue(state)) {
    return { text: 'Nothing needs you', note: 'There is nothing to fix.', you: false }
  }
  switch (currentAttempt(state)?.stage) {
    case 'retest_review':
      return { text: 'The check needs a closer look', note: 'Parity is reviewing it.', you: false }
    case 'preview_ready':
      return { text: 'Nothing needs you', note: 'The fix is being checked again.', you: false }
    case 'retest_failed':
      return {
        text: 'Nothing needs you',
        note: "The last try didn't pass. Another is on the way.",
        you: false,
      }
    case 'retest_blocked':
      return {
        text: 'Nothing needs you',
        note: 'The retest was blocked. It will run again.',
        you: false,
      }
    default:
      return { text: 'Nothing needs you', note: 'A fix is being prepared.', you: false }
  }
}

/** "Needs you", for the fix on this page. */
export function FixNeedsYou() {
  const { state } = useDashboard()
  const next = fixNext(state)

  return (
    <Tile
      title="Needs you"
      info="What this fix is waiting on. Nothing here means Parity is handling it."
    >
      <div className="flex items-center gap-3">
        <IconDot icon={next.you ? Bell : Check} tone={next.you ? 'blue' : 'ink'} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="text-[15px] leading-[1.3] font-medium tracking-[-0.01em] text-ink">
            {next.text}
          </p>
          {next.note && <p className="text-[13px] text-ink-muted">{next.note}</p>}
        </div>
      </div>
    </Tile>
  )
}
