'use client'

import { Bell, Check } from 'lucide-react'
import Link from 'next/link'

import { approval, currentAttempt, decisions } from '@/lib/case/selectors'
import type { CaseState } from '@/lib/case/reducer'
import { currentGap, openIssues } from '@/lib/dashboard/views'

import { useDashboard } from '../DashboardProvider'
import { IconDot, Tile } from '../ui/Tile'

type Next = { text: string; note?: string; action?: { href: string; label: string } }

/** The single next thing for the merchant, or "Nothing needs you". No internal codes. */
function nextStep(state: CaseState): Next {
  if (approval(state).canApprove) {
    return {
      text: 'Your fix is ready for your approval',
      note: 'It passed an independent retest.',
      action: { href: '/dashboard/fixes', label: 'Review the fix' },
    }
  }
  const standing = decisions(state).standing
  if (standing?.data.decision === 'approve_for_release_review') {
    return {
      text: 'Nothing needs you',
      note: 'You approved the fix. It goes live when someone releases it.',
    }
  }
  if (standing) {
    return { text: 'Nothing needs you', note: 'A new fix is on the way.' }
  }
  const attempt = currentAttempt(state)
  switch (attempt?.stage) {
    case 'retest_review':
      return {
        text: 'A fix needs your review',
        action: { href: '/dashboard/fixes', label: 'Review the fix' },
      }
    case 'claimed':
      return { text: 'Nothing needs you', note: 'A fix is being prepared.' }
    case 'preview_ready':
      return { text: 'Nothing needs you', note: 'A fix is being retested.' }
    case 'retest_failed':
      return { text: 'Nothing needs you', note: "The last try didn't pass. Another is on the way." }
    case 'retest_blocked':
      return { text: 'Nothing needs you', note: 'The retest was blocked. It will run again.' }
    default:
      break
  }
  if (currentGap(state).kind === 'gap' || openIssues(state) > 0) {
    return {
      text: 'A price needs a fix',
      action: { href: '/dashboard/checks', label: 'See the check' },
    }
  }

  return { text: 'Nothing needs you', note: 'Every price matched.' }
}

export function NeedsYou() {
  const { state } = useDashboard()
  const next = nextStep(state)

  return (
    <Tile
      title="Needs you"
      info="The one thing waiting on you right now, such as approving a fix. Nothing here means Parity is handling it."
    >
      <div className="flex items-center gap-3">
        <IconDot icon={next.action ? Bell : Check} tone={next.action ? 'blue' : 'ink'} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="text-[16px] leading-[1.3] font-medium tracking-[-0.01em] text-ink">
            {next.text}
          </p>
          {next.note && <p className="text-[13px] text-ink-muted">{next.note}</p>}
        </div>
        {next.action && (
          <Link href={next.action.href} className="pill pill-sm pill-primary shrink-0">
            {next.action.label}
          </Link>
        )}
      </div>
    </Tile>
  )
}
