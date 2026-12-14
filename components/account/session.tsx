'use client'

import { ArrowRight, LogOut } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { nextStep, setAccount, signOut, useWorkspace } from '@/lib/onboarding/workspace'

import { CARD, DemoChip, initialsOf } from './ui'

/**
 * Whether to show "You're signed in" instead of a form. The workspace is empty on the server and
 * during hydration, so the form renders first and the notice appears once the browser's copy is
 * read. `leave()` keeps the form up while a submit navigates away (no flash of the notice).
 */
export function useAccountGate() {
  const ws = useWorkspace()
  const [leaving, setLeaving] = useState(false)

  return {
    ws,
    signedIn: Boolean(ws.account) && !leaving,
    leave: () => setLeaving(true),
  }
}

/** The one-click demo account: a ready-made merchant, then the same flow as everyone else. */
export const DEMO_ACCOUNT = {
  name: 'Demo Merchant',
  email: 'demo@parity.test',
  storeName: 'Northwind Goods',
} as const

export function DemoAccountButton({ onLeave }: { onLeave?: () => void }) {
  const router = useRouter()

  return (
    <button
      type="button"
      className="pill pill-secondary w-full justify-center !rounded-[6px]"
      onClick={() => {
        onLeave?.()
        setAccount({ kind: 'demo', ...DEMO_ACCOUNT, createdAt: new Date().toISOString() })
        router.push('/connect')
      }}
    >
      Use the demo account
    </button>
  )
}

/** "or" between the demo button and the form. */
export function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-[12px] font-medium tracking-[0.08em] text-ink-faint uppercase">
      <span className="h-px flex-1 bg-black/[0.07]" />
      or
      <span className="h-px flex-1 bg-black/[0.07]" />
    </div>
  )
}

/** Shown on /signup and /signin when this browser already holds an account. Never redirects. */
export function SignedInNotice() {
  const router = useRouter()
  const ws = useWorkspace()
  const account = ws.account
  if (!account) {
    return null
  }
  const who = account.kind === 'guest' ? 'a guest' : account.name

  return (
    <section aria-labelledby="signed-in-title" className={CARD}>
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-[15px] font-medium text-white"
        >
          {initialsOf(account)}
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id="signed-in-title" className="text-[20px] font-medium tracking-[-0.015em] text-ink">
            You&apos;re signed in as {who}
          </h2>
          <p className="truncate text-[14px] text-ink-muted">
            {account.storeName}
            {account.email && ` · ${account.email}`}
          </p>
        </div>
        <span className="ml-auto hidden sm:inline">
          <DemoChip>{account.kind === 'guest' ? 'Guest' : 'Demo account'}</DemoChip>
        </span>
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="pill pill-sm pill-primary"
          onClick={() => router.push(nextStep(ws))}
        >
          Continue
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </button>
        <button type="button" className="pill pill-sm pill-secondary" onClick={signOut}>
          <LogOut aria-hidden="true" className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </section>
  )
}
