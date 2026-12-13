'use client'

import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { nextStep, signIn } from '@/lib/onboarding/workspace'

import { GuestButton, SignedInNotice, useAccountGate } from './session'
import { CARD, DemoChip, Field, Promises, isEmail } from './ui'

/** Email only: the demo account lives in this browser, so there is no password to check. */
export function SignInForm({ onLeave }: { onLeave?: () => void }) {
  const router = useRouter()
  const [error, setError] = useState<string>()
  const [notFound, setNotFound] = useState(false)

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const email = String(new FormData(e.currentTarget).get('email') ?? '').trim()
    setNotFound(false)
    if (!email || !isEmail(email)) {
      setError(email ? 'Enter an email like you@yourstore.com.' : 'Enter your work email.')
      const input = e.currentTarget.elements.namedItem('email')
      if (input instanceof HTMLInputElement) {
        input.focus()
      }
      return
    }
    setError(undefined)
    const ws = signIn(email)
    if (ws) {
      onLeave?.()
      router.push(nextStep(ws))
      return
    }
    setNotFound(true)
  }

  return (
    <section aria-labelledby="signin-title" className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="signin-title" className="text-[20px] font-medium tracking-[-0.015em] text-ink">
          Sign in
        </h2>
        <DemoChip>Demo account</DemoChip>
      </div>
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
        <Field
          id="email"
          label="Work email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@yourstore.com"
          error={error}
          onChange={() => {
            setError(undefined)
            setNotFound(false)
          }}
        />
        <div aria-live="polite">
          {notFound && (
            <p className="rounded-[14px] border border-[#ececec] bg-[#fafafa] px-3.5 py-3 text-[14px] leading-[20px] text-ink-soft">
              No account with that email in this browser.{' '}
              <Link href="/signup" className="link-dotted font-medium text-ink">
                Create one
              </Link>
            </p>
          )}
        </div>
        <div className="flex flex-col gap-3">
          <button type="submit" className="pill pill-primary self-start">
            Continue
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </button>
          <p className="text-[13px] leading-[19px] text-ink-muted">
            Demo accounts are kept in the browser you signed up in. There is no password.
          </p>
        </div>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ececec] pt-5 text-[14px] text-ink-soft">
        <p>
          New to Parity?{' '}
          <Link href="/signup" className="link-dotted font-medium text-ink">
            Create an account
          </Link>
        </p>
        <GuestButton onLeave={onLeave} />
      </div>
    </section>
  )
}

/** /signin: the form, or "You're signed in" when this browser already has an account. */
export function SignInScreen() {
  const gate = useAccountGate()

  return (
    <div className="flex flex-col gap-10">
      <div className="w-full max-w-[560px]">
        {gate.signedIn ? <SignedInNotice /> : <SignInForm onLeave={gate.leave} />}
      </div>
      <Promises />
    </div>
  )
}
