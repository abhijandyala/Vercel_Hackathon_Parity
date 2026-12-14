import type { Metadata } from 'next'

import { AuthBackdrop } from '@/components/account/AuthBackdrop'
import { SignInScreen } from '@/components/account/SignInForm'

export const metadata: Metadata = {
  title: 'Sign in · Parity',
}

export default function Page() {
  return (
    <AuthBackdrop>
      <SignInScreen />
    </AuthBackdrop>
  )
}
