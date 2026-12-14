'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { setAccount } from '@/lib/onboarding/workspace'

import { DemoAccountButton, OrDivider, SignedInNotice, useAccountGate } from './session'
import { CARD, Field, isEmail } from './ui'

type Values = { name: string; email: string; storeName: string }
type Errors = Partial<Record<keyof Values, string>>

function validate(v: Values): Errors {
  const errors: Errors = {}
  if (!v.name) {
    errors.name = 'Enter your name.'
  }
  if (!v.email) {
    errors.email = 'Enter your work email.'
  } else if (!isEmail(v.email)) {
    errors.email = 'Enter an email like you@yourstore.com.'
  }
  if (!v.storeName) {
    errors.storeName = 'Enter your store name.'
  }

  return errors
}

/** Name, work email and store name. No password: the demo account lives in this browser. */
export function SignUpForm({ onLeave }: { onLeave?: () => void }) {
  const router = useRouter()
  const [errors, setErrors] = useState<Errors>({})

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const values: Values = {
      name: String(data.get('name') ?? '').trim(),
      email: String(data.get('email') ?? '').trim(),
      storeName: String(data.get('storeName') ?? '').trim(),
    }
    const found = validate(values)
    setErrors(found)
    const first = (Object.keys(found) as (keyof Values)[])[0]
    if (first) {
      const input = e.currentTarget.elements.namedItem(first)
      if (input instanceof HTMLInputElement) {
        input.focus()
      }
      return
    }
    onLeave?.()
    setAccount({ kind: 'demo', ...values, createdAt: new Date().toISOString() })
    router.push('/connect')
  }

  const clear = (key: keyof Values) => () =>
    errors[key] && setErrors((prev) => ({ ...prev, [key]: undefined }))

  return (
    <section aria-labelledby="signup-title" className={CARD}>
      <div className="flex flex-col gap-1.5">
        <h1 id="signup-title" className="text-[26px] font-medium tracking-[-0.025em] text-ink">
          Create your account
        </h1>
        <p className="text-[15px] leading-[22px] text-ink-muted">
          Then connect your store. Parity only reads.
        </p>
      </div>
      <DemoAccountButton onLeave={onLeave} />
      <OrDivider />
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
        <Field
          id="name"
          label="Name"
          autoComplete="name"
          placeholder="Ada Lovelace"
          error={errors.name}
          onChange={clear('name')}
        />
        <Field
          id="email"
          label="Work email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@yourstore.com"
          error={errors.email}
          onChange={clear('email')}
        />
        <Field
          id="storeName"
          label="Store name"
          autoComplete="organization"
          placeholder="Northwind Goods"
          error={errors.storeName}
          onChange={clear('storeName')}
        />
        <button
          type="submit"
          className="pill pill-primary mt-1 w-full justify-center !rounded-[6px]"
        >
          Create account
        </button>
      </form>
      <p className="text-center text-[14px] text-ink-soft">
        Already have an account?{' '}
        <Link href="/signin" className="link-dotted font-medium text-ink">
          Sign in
        </Link>
      </p>
      <p className="-mt-3 text-center text-[12px] leading-[17px] text-ink-faint">
        Kept in this browser only. No password, nothing sent to a server.
      </p>
    </section>
  )
}

/** /signup: the form, or "You're signed in" when this browser already has an account. */
export function SignUpScreen() {
  const gate = useAccountGate()

  return gate.signedIn ? <SignedInNotice /> : <SignUpForm onLeave={gate.leave} />
}
