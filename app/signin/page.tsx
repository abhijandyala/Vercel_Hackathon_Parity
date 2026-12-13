import type { Metadata } from 'next'

import { SignInScreen } from '@/components/account/SignInForm'
import { OnboardingShell } from '@/components/onboarding/OnboardingShell'

export const metadata: Metadata = {
  title: 'Sign in · Parity',
}

export default function SignInPage() {
  return (
    <OnboardingShell
      step="account"
      band="Account"
      lead="Welcome back."
      rest="Sign in with the email you used here, and pick up where you left off."
    >
      <SignInScreen />
    </OnboardingShell>
  )
}
