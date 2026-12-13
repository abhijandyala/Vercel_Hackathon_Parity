import type { Metadata } from 'next'

import { SignUpScreen } from '@/components/account/SignUpForm'
import { OnboardingShell } from '@/components/onboarding/OnboardingShell'

export const metadata: Metadata = {
  title: 'Create your account · Parity',
}

export default function SignUpPage() {
  return (
    <OnboardingShell
      step="account"
      band="Account"
      lead="Create your Parity account."
      rest="Then connect your store. Parity reads; it never buys or changes your live store."
    >
      <SignUpScreen />
    </OnboardingShell>
  )
}
