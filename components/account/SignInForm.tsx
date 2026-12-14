'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { nextStep, signIn } from '@/lib/onboarding/workspace'

import { DemoAccountButton, OrDivider, SignedInNotice, useAccountGate } from './session'
import { CARD, Field, isEmail } from './ui'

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
      <div className="flex flex-col gap-1.5">
        <h1 id="signin-title" className="text-[26px] font-medium tracking-[-0.025em] text-ink">
          Welcome back
        </h1>
        <p className="text-[15px] leading-[22px] text-ink-muted">
          Sign in with the email you used here.
        </p>
      </div>
      <DemoAccountButton onLeave={onLeave} />
      <OrDivider />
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
            <p className="rounded-[6px] border border-[#ececec] bg-[#fafafa] px-3.5 py-3 text-[14px] leading-[20px] text-ink-soft">
              No account with that email in this browser.{' '}
              <Link href="/signup" className="link-dotted font-medium text-ink">
                Create one
              </Link>
            </p>
          )}
        </div>
        <button type="submit" className="pill pill-primary w-full justify-center !rounded-[6px]">
          Continue
        </button>
      </form>
      <p className="text-center text-[14px] text-ink-soft">
        New to Parity?{' '}
        <Link href="/signup" className="link-dotted font-medium text-ink">
          Create an account
        </Link>
      </p>
    </section>
  )
}

/** /signin: the form, or "You're signed in" when this browser already has an account. */
export function SignInScreen() {
  const gate = useAccountGate()

  return gate.signedIn ? <SignedInNotice /> : <SignInForm onLeave={gate.leave} />
}
