'use client'

import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { setAccount } from '@/lib/onboarding/workspace'

import { GuestButton, SignedInNotice, useAccountGate } from './session'
import { CARD, DemoChip, Field, Promises, isEmail } from './ui'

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="signup-title" className="text-[20px] font-medium tracking-[-0.015em] text-ink">
          Create your account
        </h2>
        <DemoChip>Demo account</DemoChip>
      </div>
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
        <div className="flex flex-col gap-3 pt-1">
          <button type="submit" className="pill pill-primary self-start">
            Create account
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </button>
          <p className="text-[13px] leading-[19px] text-ink-muted">
            A demo account kept in this browser only. There is no password, and nothing is sent to a
            server.
          </p>
        </div>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ececec] pt-5 text-[14px] text-ink-soft">
        <p>
          Already have an account?{' '}
          <Link href="/signin" className="link-dotted font-medium text-ink">
            Sign in
          </Link>
        </p>
        <GuestButton onLeave={onLeave} />
      </div>
    </section>
  )
}

/** /signup: the form, or "You're signed in" when this browser already has an account. */
export function SignUpScreen() {
  const gate = useAccountGate()

  return (
    <div className="flex flex-col gap-10">
      <div className="w-full max-w-[560px]">
        {gate.signedIn ? <SignedInNotice /> : <SignUpForm onLeave={gate.leave} />}
      </div>
      <Promises />
    </div>
  )
}
